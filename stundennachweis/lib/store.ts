"use client";

// Gerätespeicher + Abgleich mit Supabase.
// Jeder Knopfdruck landet sofort im localStorage und wird gesendet, sobald Netz
// da ist. Stempeln geht also auch im Funkloch zwischen den Regalen.

import { useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase";
import { addDays, berlinDay, isRunning, toMinute, type Shift } from "./logic";

export interface Member {
  user_id: string;
  company_id: string;
  full_name: string;
  role: "worker" | "office";
  active: boolean;
}

export interface Company {
  id: string;
  name: string;
  join_code: string;
}

interface Profile {
  userId: string;
  email: string;
  member: Member;
  company: Company;
}

export interface Entry {
  doc: Shift;
  /** Noch nicht (vollständig) beim Server. */
  dirty: boolean;
  /** Zählt lokale Änderungen, um Änderungen während des Sendens zu erkennen. */
  mod: number;
  /** Der Server hat den Inhalt abgelehnt; die Person muss korrigieren. */
  error?: string;
}

export interface State {
  phase: "loading" | "login" | "onboard" | "inactive" | "ready";
  profile: Profile | null;
  shifts: Record<string, Entry>;
  syncProblem: string | null;
  /** Nach „Passwort vergessen“: zuerst ein neues Passwort setzen. */
  recovery: boolean;
}

export const SHIFT_COLUMNS =
  "id,started_at,ended_at,break_min,note,start_late,end_late,status,confirmed_at,reason,reason_by,checked_at,checked_by,rev,worker_name,company_name";

const PROFILE_KEY = "st:profile";
const shiftsKey = (userId: string) => `st:shifts:${userId}`;
const KEEP_DAYS = 400;

const initial: State = { phase: "loading", profile: null, shifts: {}, syncProblem: null, recovery: false };
let state: State = initial;
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useStore(): State {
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

function setShifts(shifts: Record<string, Entry>) {
  set({ shifts });
  if (!state.profile) return;
  try {
    localStorage.setItem(shiftsKey(state.profile.userId), JSON.stringify(shifts));
  } catch {
    set({ syncProblem: "Der Speicher auf diesem Gerät ist voll. Bitte App geöffnet lassen, bis alles gesendet ist." });
  }
}

const setEntry = (id: string, entry: Entry) => setShifts({ ...state.shifts, [id]: entry });

function dropEntry(id: string) {
  const { [id]: _, ...rest } = state.shifts;
  setShifts(rest);
}

/** Eigene Schichten, neueste zuerst. */
export const ownShifts = (shifts: Record<string, Entry>): Shift[] =>
  Object.values(shifts).map((e) => e.doc).sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));

// ----------------------------------------------------------------- Anmeldung

let started = false;

export function start() {
  if (started) return;
  started = true;

  const cached = read<Profile>(PROFILE_KEY);
  if (cached)
    set({
      phase: "ready",
      profile: cached,
      shifts: read<Record<string, Entry>>(shiftsKey(cached.userId)) ?? {},
    });

  void refresh();
  // Supabase-Aufrufe dürfen nicht direkt im Callback laufen (Deadlock).
  supabase.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") set({ recovery: true });
    if (event === "SIGNED_IN" || event === "SIGNED_OUT") setTimeout(() => void refresh(), 0);
  });
  window.addEventListener("online", () => void refresh());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void refresh();
  });
  setInterval(() => void sync(), 20_000);
}

let refreshing: Promise<void> | null = null;

/** Profil und Schichten neu laden, danach Offenes senden. */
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
    set({ phase: "login", profile: null, shifts: {} });
    return;
  }

  const member = await supabase.from("st_members").select("*").eq("user_id", user.id).maybeSingle();
  if (member.error) return loadFailed(user.id);
  if (!member.data || !member.data.active) {
    localStorage.removeItem(PROFILE_KEY);
    set({ phase: member.data ? "inactive" : "onboard", profile: null, shifts: {} });
    return;
  }

  const [company, shifts] = await Promise.all([
    supabase.from("st_companies").select("id,name,join_code").single(),
    supabase
      .from("st_shifts")
      .select(SHIFT_COLUMNS)
      .eq("user_id", user.id)
      .gte("started_at", `${addDays(berlinDay(Date.now()), -KEEP_DAYS)}T00:00:00Z`)
      .order("started_at", { ascending: false }),
  ]);
  if (company.error || shifts.error) return loadFailed(user.id);

  const profile: Profile = { userId: user.id, email: user.email ?? "", member: member.data, company: company.data };
  const local =
    state.profile?.userId === user.id ? state.shifts : read<Record<string, Entry>>(shiftsKey(user.id)) ?? {};

  const merged: Record<string, Entry> = {};
  for (const [id, e] of Object.entries(local)) if (e.dirty) merged[id] = e;
  for (const doc of shifts.data as Shift[]) {
    if (merged[doc.id]) continue;
    // Neuere lokale Fassung behalten: Die Antwort kann ein Speichern überholt haben.
    const mine = local[doc.id];
    merged[doc.id] = mine && mine.doc.rev > doc.rev ? mine : { doc, dirty: false, mod: mine?.mod ?? 0 };
  }

  set({ phase: "ready", profile, syncProblem: null });
  setShifts(merged);
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Voller Speicher wurde schon gemeldet.
  }
  await sync();
}

function loadFailed(userId: string) {
  // Nie die Daten eines anderen Kontos weiter anzeigen.
  if (state.profile && state.profile.userId !== userId) set({ phase: "loading", profile: null, shifts: {} });
  set({
    syncProblem: navigator.onLine
      ? "Der Server ist gerade nicht erreichbar. Deine Einträge bleiben auf dem Gerät gespeichert."
      : null,
  });
}

export function endRecovery() {
  set({ recovery: false });
  return refresh();
}

export const hasUnsent = () => Object.values(state.shifts).some((e) => e.dirty);

export async function signOut() {
  const userId = state.profile?.userId;
  const unsent = hasUnsent();
  await supabase.auth.signOut({ scope: "local" });
  localStorage.removeItem(PROFILE_KEY);
  // Nicht gesendete Schichten bleiben liegen und gehen nach der nächsten Anmeldung raus.
  if (userId && !unsent) localStorage.removeItem(shiftsKey(userId));
  set({ phase: "login", profile: null, shifts: {}, recovery: false });
}

// ------------------------------------------------------------------- Stempeln

/** Neue Schicht: ohne `end` läuft sie, mit `end` ist sie nachgetragen. */
export function addShift(startMs: number, endMs: number | null = null) {
  const { member, company } = state.profile!;
  // Doppeltipp: Es läuft schon eine.
  if (endMs === null && Object.values(state.shifts).some((e) => isRunning(e.doc))) return;
  const id = crypto.randomUUID();
  const late = (ms: number | null) => ms !== null && Date.now() - ms > 10 * 60_000;
  setEntry(id, {
    doc: {
      id,
      started_at: new Date(toMinute(startMs)).toISOString(),
      ended_at: endMs === null ? null : new Date(toMinute(endMs)).toISOString(),
      break_min: null,
      note: "",
      start_late: late(startMs),
      end_late: late(endMs),
      status: "open",
      confirmed_at: null,
      reason: null,
      reason_by: null,
      checked_at: null,
      checked_by: null,
      rev: 0,
      worker_name: member.full_name,
      company_name: company.name,
    },
    dirty: true,
    mod: 1,
  });
  void sync();
}

type Change = Partial<Pick<Shift, "started_at" | "ended_at" | "break_min" | "note" | "status" | "confirmed_at">>;

export function changeShift(id: string, change: Change) {
  const old = state.shifts[id];
  if (!old || old.doc.status === "confirmed" || old.doc.status === "void") return;
  setEntry(id, { doc: { ...old.doc, ...change }, dirty: true, mod: old.mod + 1 });
  void sync();
}

/** Eigene, unbestätigte Schicht verwerfen; gibt einen Fehlertext zurück oder null. */
export async function discardShift(id: string, reason: string): Promise<string | null> {
  const e = state.shifts[id];
  if (!e) return null;
  // Läuft gerade ein Senden, erst dessen Ergebnis abwarten.
  if (syncing) return "Die Schicht wird gerade gesendet. Bitte kurz warten und erneut versuchen.";
  if (e.doc.rev === 0) {
    dropEntry(id);
    await refresh();
    return null;
  }
  const { error } = await supabase.rpc("st_void_shift", { p_id: id, p_reason: reason });
  if (error) return error.code === "P0001" ? error.message : "Zum Verwerfen brauchst du Netz. Bitte erneut versuchen.";
  dropEntry(id);
  await refresh();
  return null;
}

// ------------------------------------------------------------------- Abgleich

let syncing = false;

export async function sync() {
  if (syncing || !state.profile || !navigator.onLine) return;
  syncing = true;
  try {
    const userId = state.profile.userId;
    for (;;) {
      // Älteste zuerst, damit eine beendete Schicht vor der nächsten ankommt.
      const next = Object.values(state.shifts)
        .filter((e) => e.dirty && !e.error)
        .sort((a, b) => Date.parse(a.doc.started_at) - Date.parse(b.doc.started_at))[0];
      if (!next || state.profile?.userId !== userId) break;
      if (!(await push(next, userId))) break;
    }
  } catch {
    set({ syncProblem: "Senden hat nicht geklappt. Es wird automatisch erneut versucht." });
  } finally {
    syncing = false;
  }
}

/** true = erledigt (gespeichert oder zur Korrektur geparkt), false = später erneut. */
async function push({ doc, mod }: Entry, userId: string): Promise<boolean> {
  const { id } = doc;
  const { data, error } = await supabase.rpc("st_save_shift", {
    p_id: id,
    p_start: doc.started_at,
    p_end: doc.ended_at,
    p_break: doc.break_min,
    p_note: doc.note,
    p_confirm: doc.status === "confirmed",
    p_base_rev: doc.rev,
  });

  if (state.profile?.userId !== userId) return false;
  if (!error) {
    accept(id, data as Shift, mod);
    set({ syncProblem: null });
    return true;
  }

  if (error.message === "ST_CONFLICT") {
    const server = await supabase.from("st_shifts").select(SHIFT_COLUMNS).eq("id", id).maybeSingle();
    if (server.error || state.profile?.userId !== userId) return false;
    const now = state.shifts[id];
    if (!now) return true;
    const theirs = server.data as Shift | null;
    // Solange sie offen ist, schreibt nur diese Person daran: Die letzte Eingabe gilt.
    // Sonst hat inzwischen das Büro entschieden oder sie ist schon bestätigt.
    if (!theirs) setEntry(id, { ...now, doc: { ...now.doc, rev: 0 } });
    else if (theirs.status === "open" && theirs.rev !== now.doc.rev) setEntry(id, { ...now, doc: { ...now.doc, rev: theirs.rev } });
    else setEntry(id, { doc: theirs, dirty: false, mod: now.mod + 1 });
    return true;
  }

  // Fehler mit SQL-Code: Der Server lehnt den Inhalt ab. Alles andere
  // (kein Netz, Anmeldung abgelaufen) wird später erneut versucht.
  if (/^(P0001|22|23)/.test(error.code ?? "")) {
    const now = state.shifts[id];
    if (now)
      setEntry(id, {
        ...now,
        error: error.code === "P0001" ? error.message : "Diese Zeiten konnten nicht gespeichert werden.",
        doc: now.doc.status === "confirmed" ? { ...now.doc, status: "open", confirmed_at: null } : now.doc,
      });
    return true;
  }
  set({ syncProblem: "Senden hat nicht geklappt. Es wird automatisch erneut versucht." });
  return false;
}

function accept(id: string, saved: Shift, mod: number) {
  const now = state.shifts[id];
  if (!now) return;
  if (now.mod === mod) setEntry(id, { doc: pick(saved), dirty: false, mod });
  // Währenddessen weitergearbeitet: nur die neue Fassungsnummer übernehmen.
  else setEntry(id, { ...now, doc: { ...now.doc, rev: saved.rev } });
}

const pick = (s: Shift) =>
  Object.fromEntries(SHIFT_COLUMNS.split(",").map((k) => [k, s[k as keyof Shift]])) as unknown as Shift;
