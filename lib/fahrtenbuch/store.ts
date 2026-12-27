"use client";

// Gerätespeicher + Abgleich mit Supabase.
// Jede Eingabe landet sofort im localStorage und wird gesendet, sobald Netz da
// ist. Der Fahrer kann also auch im Funkloch oder in der Tiefgarage arbeiten.

import { useSyncExternalStore } from "react";
import { supabase } from "@/lib/fahrtenbuch/supabase";
import { addDays, berlinDay, emptyDay, type DayDoc } from "./logic";

export interface Member {
  user_id: string;
  company_id: string;
  full_name: string;
  role: "driver" | "office";
  active: boolean;
}

export interface Company {
  id: string;
  name: string;
  join_code: string;
}

export interface Vehicle {
  id: string;
  plate: string;
  label: string;
  active: boolean;
  last_km: number | null;
}

interface Profile {
  userId: string;
  member: Member;
  company: Company;
  vehicles: Vehicle[];
}

export interface Entry {
  doc: DayDoc;
  /** Noch nicht (vollständig) beim Server. */
  dirty: boolean;
  /** Zählt lokale Änderungen, um Änderungen während des Sendens zu erkennen. */
  mod: number;
  /** Zuletzt gesendeter Inhalt – falls die Antwort unterwegs verloren ging. */
  sent?: string;
  /** Der Server hat eine andere Fassung; der Fahrer muss entscheiden. */
  conflict?: DayDoc;
  error?: string;
}

export interface State {
  phase: "loading" | "login" | "onboard" | "inactive" | "ready";
  profile: Profile | null;
  days: Record<string, Entry>;
  syncProblem: string | null;
}

const PROFILE_KEY = "fb:profile";
const daysKey = (userId: string) => `fb:days:${userId}`;
const KEEP_DAYS = 35;
const DAY_COLUMNS =
  "day,kind,events,legs,note,signature,status,return_reason,submitted_at,rev";

const initial: State = { phase: "loading", profile: null, days: {}, syncProblem: null };
let state: State = initial;
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useFahrtenbuch(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => initial
  );
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function setEntry(day: string, entry: Entry) {
  const days = { ...state.days, [day]: entry };
  set({ days });
  if (!state.profile) return;
  try {
    localStorage.setItem(daysKey(state.profile.userId), JSON.stringify(days));
  } catch {
    set({ syncProblem: "Der Speicher auf diesem Gerät ist voll. Bitte App geöffnet lassen, bis alles gesendet ist." });
  }
}

/** Vergleichbarer Inhalt; die Datenbank sortiert JSON-Schlüssel um. */
function fingerprint(d: DayDoc): string {
  return JSON.stringify([
    d.kind,
    d.events.map((e) => [e.t, e.type, !!e.manual]),
    d.legs.map((l) => [l.id, l.vehicleId, l.plate, l.startPlace, l.startKm, l.endPlace, l.endKm, l.purpose]),
    d.note,
    d.signature,
    d.status === "submitted",
  ]);
}

// ----------------------------------------------------------------- Anmeldung

let started = false;

export function start() {
  if (started) return;
  started = true;

  const cached = read<Profile>(PROFILE_KEY);
  if (cached) {
    set({
      phase: "ready",
      profile: cached,
      days: read<Record<string, Entry>>(daysKey(cached.userId)) ?? {},
    });
  }

  void refresh();
  // Supabase-Aufrufe dürfen nicht direkt im Callback laufen (Deadlock).
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT") setTimeout(() => void refresh(), 0);
  });
  window.addEventListener("online", () => void refresh());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void refresh();
  });
  setInterval(() => void sync(), 20_000);
}

let refreshing: Promise<void> | null = null;

/** Profil, Fahrzeuge und Tage neu laden, danach Offenes senden. */
export function refresh(): Promise<void> {
  refreshing ??= doRefresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function doRefresh() {
  const { data, error: authError } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) {
    // Ohne Netz kann das Token nicht erneuert werden – dann offline weiter.
    if ((authError || !navigator.onLine) && state.profile) return;
    set({ phase: "login", profile: null, days: {} });
    return;
  }

  const member = await supabase.from("fb_members").select("*").eq("user_id", user.id).maybeSingle();
  if (member.error) return loadFailed(user.id);
  if (!member.data) {
    set({ phase: "onboard", profile: null, days: {} });
    return;
  }
  if (!member.data.active) {
    set({ phase: "inactive", profile: null, days: {} });
    return;
  }

  const [company, vehicles, days] = await Promise.all([
    supabase.from("fb_companies").select("id,name,join_code").single(),
    supabase.from("fb_vehicles").select("id,plate,label,active,last_km").order("plate"),
    supabase
      .from("fb_days")
      .select(DAY_COLUMNS)
      .eq("driver_id", user.id)
      .gte("day", addDays(berlinDay(Date.now()), -KEEP_DAYS)),
  ]);
  if (company.error || vehicles.error || days.error) return loadFailed(user.id);

  const profile: Profile = {
    userId: user.id,
    member: member.data,
    company: company.data,
    vehicles: vehicles.data,
  };
  const local =
    state.profile?.userId === user.id
      ? state.days
      : read<Record<string, Entry>>(daysKey(user.id)) ?? {};

  const merged: Record<string, Entry> = {};
  for (const [day, e] of Object.entries(local)) if (e.dirty) merged[day] = e;
  for (const doc of days.data as DayDoc[]) {
    // Neuere lokale Fassung behalten: Die Antwort kann ein Speichern überholt haben.
    const mine = local[doc.day];
    if (!merged[doc.day]) merged[doc.day] = mine && mine.doc.rev > doc.rev ? mine : { doc, dirty: false, mod: 0 };
  }

  set({ phase: "ready", profile, days: merged, syncProblem: null });
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    localStorage.setItem(daysKey(user.id), JSON.stringify(merged));
  } catch {
    // Voller Speicher wird beim nächsten Eintrag gemeldet.
  }
  await sync();
}

function loadFailed(userId: string) {
  // Nie die Daten eines anderen Kontos weiter anzeigen.
  if (state.profile && state.profile.userId !== userId) set({ phase: "loading", profile: null, days: {} });
  set({
    syncProblem: navigator.onLine
      ? "Der Server ist gerade nicht erreichbar. Deine Einträge bleiben auf dem Gerät gespeichert."
      : null,
  });
}

export const hasUnsent = () => Object.values(state.days).some((e) => e.dirty);

export async function signOut() {
  const userId = state.profile?.userId;
  const unsent = hasUnsent();
  await supabase.auth.signOut({ scope: "local" });
  localStorage.removeItem(PROFILE_KEY);
  // Nicht gesendete Tage bleiben liegen und gehen nach der nächsten Anmeldung raus.
  if (userId && !unsent) localStorage.removeItem(daysKey(userId));
  set({ phase: "login", profile: null, days: {} });
}

// ------------------------------------------------------------ Tage bearbeiten

let syncTimer: ReturnType<typeof setTimeout> | undefined;

export function updateDay(day: string, change: (doc: DayDoc) => DayDoc) {
  const old = state.days[day] ?? { doc: emptyDay(day), dirty: false, mod: 0 };
  if (old.doc.status === "submitted") return;
  setEntry(day, { ...old, doc: change(old.doc), dirty: true, mod: old.mod + 1, error: undefined });
  // Beim Tippen nicht jeden Buchstaben einzeln senden.
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => void sync(), 600);
}

export function resolveConflict(day: string, keep: "device" | "server") {
  const e = state.days[day];
  if (!e?.conflict) return;
  const server = e.conflict;
  if (keep === "server" || server.status === "submitted")
    setEntry(day, { doc: server, dirty: false, mod: e.mod + 1 });
  else
    setEntry(day, { doc: { ...e.doc, rev: server.rev }, dirty: true, mod: e.mod + 1 });
  void sync();
}

// ------------------------------------------------------------------- Abgleich

let syncing = false;

export async function sync() {
  if (syncing || !state.profile || !navigator.onLine) return;
  syncing = true;
  try {
    const userId = state.profile.userId;
    for (;;) {
      const next = Object.entries(state.days).find(([, e]) => e.dirty && !e.conflict && !e.error);
      if (!next || state.profile?.userId !== userId) break;
      if (!(await push(next[0], next[1], userId))) break;
    }
  } finally {
    syncing = false;
  }
}

/** true = erledigt (gespeichert oder beim Fahrer geparkt), false = später erneut. */
async function push(day: string, entry: Entry, userId: string): Promise<boolean> {
  const { doc, mod } = entry;
  const print = fingerprint(doc);
  setEntry(day, { ...entry, sent: print });

  const { data, error } = await supabase.rpc("fb_save_day", {
    p_day: day,
    p_kind: doc.kind,
    p_events: doc.events,
    p_legs: doc.legs,
    p_note: doc.note,
    p_signature: doc.signature,
    p_submit: doc.status === "submitted",
    p_base_rev: doc.rev,
  });

  if (state.profile?.userId !== userId) return false;
  if (!error) {
    accept(day, data as DayDoc, mod);
    set({ syncProblem: null });
    return true;
  }

  if (error.message === "FB_CONFLICT") {
    const server = await supabase
      .from("fb_days")
      .select(DAY_COLUMNS)
      .eq("driver_id", userId)
      .eq("day", day)
      .maybeSingle();
    if (server.error || !server.data || state.profile?.userId !== userId) return false;
    const theirs = server.data as DayDoc;
    const known = [entry.sent, print].includes(fingerprint(theirs));
    if (known) accept(day, theirs, fingerprint(theirs) === print ? mod : -1);
    else setEntry(day, { ...state.days[day], conflict: theirs });
    return true;
  }

  // Fehler mit SQL-Code: Der Server lehnt den Inhalt ab. Alles andere
  // (kein Netz, Anmeldung abgelaufen) wird später erneut versucht.
  if (/^(P0001|22|23)/.test(error.code ?? "")) {
    const now = state.days[day];
    setEntry(day, {
      ...now,
      error: error.message,
      doc: now.doc.status === "submitted" ? { ...now.doc, status: "open", signature: null } : now.doc,
    });
    return true;
  }
  set({ syncProblem: "Senden hat nicht geklappt. Es wird automatisch erneut versucht." });
  return false;
}

function accept(day: string, saved: DayDoc, mod: number) {
  const now = state.days[day];
  if (now.mod === mod) setEntry(day, { doc: pick(saved), dirty: false, mod });
  // Währenddessen weitergearbeitet: nur die neue Fassungsnummer übernehmen.
  else setEntry(day, { ...now, doc: { ...now.doc, rev: saved.rev } });
}

function pick(d: DayDoc): DayDoc {
  const { day, kind, events, legs, note, signature, status, return_reason, submitted_at, rev } = d;
  return { day, kind, events, legs, note, signature, status, return_reason, submitted_at, rev };
}
