"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download } from "lucide-react";
import toast from "react-hot-toast";
import { supabase } from "@/lib/fahrtenbuch/supabase";
import {
  ACTIVITY_LABEL, addDays, berlinDay, berlinTime, currentActivity, dayEnd, dayHints, formatDay, formatDuration,
  kmTotal, openLeg, segments, toCsv, totals, type DayDoc,
} from "@/lib/fahrtenbuch/logic";
import { useFahrtenbuch, type Member } from "@/lib/fahrtenbuch/store";
import DaySheet from "./DaySheet";
import PrintButton from "./PrintButton";
import { ACTIVITY_COLOR, Button, Card, Field, Notice, fieldClass, useNow } from "./ui";

type OfficeDay = DayDoc & { id: string; driver_id: string; driver_name: string };

const LIST = "id,driver_id,driver_name,day,kind,events,legs,note,status,return_reason,submitted_at,rev";
const PAGE = 500;

/** Alle Blätter eines Zeitraums; die Datenbank liefert höchstens 1000 Zeilen pro Abruf. */
async function loadDays(from: string, to: string, driver = "", signatures = false): Promise<OfficeDay[]> {
  const all: OfficeDay[] = [];
  const size = signatures ? 100 : PAGE;
  for (let i = 0; ; i += size) {
    let q = supabase
      .from("fb_days")
      .select(signatures ? `${LIST},signature` : LIST)
      .gte("day", from)
      .lte("day", to);
    if (driver) q = q.eq("driver_id", driver);
    const { data, error } = await q.order("day", { ascending: false }).order("id").range(i, i + size - 1);
    if (error) throw error;
    all.push(...(data as unknown as OfficeDay[]));
    if (data.length < size) return all;
  }
}

const monthEnd = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};

const STATUS: Record<DayDoc["status"], [string, string]> = {
  open: ["Offen", "text-amber-800"],
  returned: ["Zurückgegeben", "text-red-700"],
  submitted: ["Abgegeben", "text-green-800"],
};

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Office() {
  const { profile } = useFahrtenbuch();
  const now = useNow(30_000);
  const today = berlinDay(now);
  const company = profile!.company.name;
  const [members, setMembers] = useState<Member[]>([]);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [driver, setDriver] = useState("");
  const [days, setDays] = useState<OfficeDay[] | null>(null);
  const [live, setLive] = useState<OfficeDay[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);

  // Der Tag vor dem Monatsersten wird für Pausen und Ruhezeiten mitgeladen.
  const from = `${month}-01`;
  useEffect(() => {
    let current = true;
    Promise.all([
      loadDays(addDays(from, -1), monthEnd(month), driver),
      loadDays(addDays(today, -1), today),
      supabase.from("fb_members").select("*").order("full_name"),
    ])
      .then(([list, recent, team]) => {
        if (!current) return;
        if (team.error) throw team.error;
        setDays(list);
        setLive(recent);
        setMembers(team.data);
        setFailed(false);
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [from, month, driver, today, reload]);

  const refresh = useCallback(() => setReload((n) => n + 1), []);
  useEffect(() => {
    const id = setInterval(() => !document.hidden && refresh(), 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  const byKey = useMemo(() => new Map((days ?? []).map((d) => [`${d.driver_id} ${d.day}`, d])), [days]);
  const shown = (days ?? []).filter((d) => d.day >= from);
  const warnings = (d: OfficeDay) => dayHints(d, byKey.get(`${d.driver_id} ${addDays(d.day, -1)}`), now);

  if (open) return <OfficeDayView id={open} company={company} now={now} onBack={() => { setOpen(null); refresh(); }} />;

  function exportDays() {
    const time = (d: OfficeDay) => totals(segments(d.events, Math.min(now, dayEnd(d.day))));
    download(
      `Fahrtenbuch-Tage-${month}.csv`,
      toCsv([
        ["Datum", "Fahrer", "Status", "Beginn", "Ende", "Lenken", "Andere Arbeit", "Bereitschaft", "Pause", "Kilometer", "Bemerkung"],
        ...shown.map((d) => {
          const t = time(d);
          const last = d.events[d.events.length - 1];
          return [
            d.day, d.driver_name, d.kind === "free" ? "Kein Fahrdienst" : STATUS[d.status][0],
            d.events[0] ? berlinTime(Date.parse(d.events[0].t)) : "",
            last?.type === "ende" ? berlinTime(Date.parse(last.t)) : "",
            formatDuration(t.lenken), formatDuration(t.arbeit), formatDuration(t.bereitschaft), formatDuration(t.pause),
            kmTotal(d.legs), d.note,
          ];
        }),
      ])
    );
  }

  function exportLegs() {
    download(
      `Fahrtenbuch-Fahrten-${month}.csv`,
      toCsv([
        ["Datum", "Fahrer", "Kennzeichen", "Startort", "km Beginn", "Zielort", "km Ende", "Kilometer", "Kunde/Zweck", "Status"],
        ...shown.flatMap((d) =>
          d.legs.map((l) => [
            d.day, d.driver_name, l.plate, l.startPlace, l.startKm, l.endPlace, l.endKm ?? "",
            l.endKm === null ? "" : l.endKm - l.startKm, l.purpose, STATUS[d.status][0],
          ])
        ),
      ])
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Büro</h1>
      {failed && <Notice level="alert">Die Daten konnten nicht geladen werden. Es wird automatisch erneut versucht.</Notice>}

      <Card title="Jetzt gerade">
        <ul className="divide-y divide-slate-200">
          {members.filter((m) => m.active && (m.role === "driver" || live.some((d) => d.driver_id === m.user_id))).map((m) => {
            const own = live.filter((d) => d.driver_id === m.user_id);
            const d = own.find((x) => x.day === today) ?? own.find((x) => { const a = currentActivity(x); return a && a !== "ende"; });
            const a = currentActivity(d);
            const leg = openLeg(d);
            return (
              <li key={m.user_id} className="flex items-center gap-3 py-2">
                <span className="size-3 shrink-0 rounded-full" style={{ background: ACTIVITY_COLOR[a ?? "ende"] }} />
                <span className="grow">
                  <span className="block font-bold">{m.full_name}</span>
                  {leg && <span className="block break-words text-sm text-slate-600">{leg.plate} · ab {leg.startPlace}</span>}
                </span>
                <span className="text-right text-sm font-semibold">
                  {d?.kind === "free" ? "Kein Fahrdienst" : a ? `${ACTIVITY_LABEL[a]} seit ${berlinTime(Date.parse(d!.events[d!.events.length - 1].t))}` : "Noch kein Eintrag"}
                </span>
              </li>
            );
          })}
        </ul>
        {!members.some((m) => m.role === "driver") && (
          <p className="text-slate-600">Noch keine Fahrer. Unter „Verwaltung“ findest du den Firmencode zum Einladen.</p>
        )}
      </Card>

      <Card title="Tagesblätter">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Monat" type="month" value={month} max={today.slice(0, 7)} onChange={(e) => /^\d{4}-\d{2}$/.test(e.target.value) && setMonth(e.target.value)} />
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-slate-700">Fahrer</span>
            <select className={fieldClass} value={driver} onChange={(e) => setDriver(e.target.value)}>
              <option value="">Alle Fahrer</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>{m.full_name}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="my-3 flex flex-wrap gap-2">
          <PrintButton
            label="Alle drucken / PDF"
            company={company}
            load={async () => (await loadDays(from, monthEnd(month), driver, true)).map((doc) => ({ doc, driver: doc.driver_name }))}
          />
          <Button small variant="light" onClick={exportLegs} disabled={!shown.length}><Download size={18} aria-hidden /> Fahrten (Excel)</Button>
          <Button small variant="light" onClick={exportDays} disabled={!shown.length}><Download size={18} aria-hidden /> Zeiten (Excel)</Button>
        </div>

        {days === null && !failed && <p className="text-slate-600">Wird geladen …</p>}
        {days !== null && !shown.length && <p className="text-slate-600">Für diesen Monat gibt es keine Blätter.</p>}
        <ul className="divide-y divide-slate-200">
          {shown.map((d) => {
            const [text, tone] = STATUS[d.status];
            const warn = warnings(d);
            return (
              <li key={d.id}>
                <button type="button" onClick={() => setOpen(d.id)} className="w-full py-3 text-left active:bg-slate-100">
                  <span className="flex justify-between gap-3">
                    <span className="font-bold">{formatDay(d.day)} · {d.driver_name}</span>
                    <span className={`shrink-0 text-sm font-bold ${tone}`}>{text}</span>
                  </span>
                  <span className="block text-sm text-slate-600">
                    {d.kind === "free"
                      ? "Kein Fahrdienst"
                      : `${formatDuration(totals(segments(d.events, Math.min(now, dayEnd(d.day)))).lenken)} Std. gelenkt · ${kmTotal(d.legs).toLocaleString("de-DE")} km · ${[...new Set(d.legs.map((l) => l.plate))].join(", ") || "ohne Fahrzeug"}`}
                  </span>
                  {warn.map((w) => (
                    <span key={w.text} className={`block text-sm font-semibold ${w.level === "alert" ? "text-red-700" : "text-amber-800"}`}>{w.text}</span>
                  ))}
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

function OfficeDayView({ id, company, now, onBack }: { id: string; company: string; now: number; onBack: () => void }) {
  const [doc, setDoc] = useState<OfficeDay | null>(null);
  const [versions, setVersions] = useState<{ rev: number; created_at: string; snapshot: OfficeDay }[]>([]);
  const [shownRev, setShownRev] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [day, old] = await Promise.all([
      supabase.from("fb_days").select(`${LIST},signature`).eq("id", id).single(),
      supabase.from("fb_day_versions").select("rev,created_at,snapshot").eq("day_id", id).order("rev"),
    ]);
    if (day.error || old.error) return setFailed(true);
    setDoc(day.data as unknown as OfficeDay);
    setVersions(old.data);
  }, [id]);
  useEffect(() => void load(), [load]);

  async function giveBack() {
    setBusy(true);
    const { error } = await supabase.rpc("fb_return_day", { p_id: id, p_reason: reason });
    setBusy(false);
    if (error) return void toast.error(error.code === "P0001" ? error.message : "Das hat nicht geklappt. Bitte erneut versuchen.");
    toast.success("An den Fahrer zurückgegeben");
    setReason("");
    await load();
  }

  const shown = versions.find((v) => v.rev === shownRev)?.snapshot ?? doc;

  return (
    <div className="space-y-4">
      <Button small variant="light" onClick={onBack}><ArrowLeft size={18} aria-hidden /> Alle Blätter</Button>
      {failed && <Notice level="alert">Das Blatt konnte nicht geladen werden.</Notice>}
      {!doc && !failed && <p>Wird geladen …</p>}
      {doc && shown && (
        <>
          {doc.status === "returned" && <Notice level="warn">Liegt beim Fahrer zur Korrektur: {doc.return_reason}</Notice>}
          {(versions.length > 1 || (versions.length === 1 && doc.status !== "submitted")) && (
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-slate-700">Fassung</span>
              <select className={fieldClass} value={shownRev ?? ""} onChange={(e) => setShownRev(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Aktueller Stand</option>
                {versions.map((v) => (
                  <option key={v.rev} value={v.rev}>
                    Abgegeben am {new Date(v.created_at).toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" })}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Card>
            <DaySheet doc={shown} driver={shown.driver_name} company={company} now={now} />
            <div className="mt-4">
              <PrintButton label="Drucken / PDF" company={company} load={() => [{ doc: shown, driver: shown.driver_name }]} />
            </div>
          </Card>
          {doc.status === "submitted" && (
            <Card title="Stimmt etwas nicht?">
              <div className="space-y-3">
                <Field label="Was soll der Fahrer korrigieren?" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
                <Button variant="light" disabled={busy || reason.trim().length < 3} onClick={giveBack}>An den Fahrer zurückgeben</Button>
                <p className="text-sm text-slate-600">Die abgegebene Fassung bleibt gespeichert.</p>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
