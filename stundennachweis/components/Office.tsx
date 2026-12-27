"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, BadgeCheck, CalendarDays, CircleSlash, Clock, Download, Files, GitCompare, ListFilter, MessageSquare, Radio, Undo2, User } from "lucide-react";
import toast from "react-hot-toast";
import { supabase } from "@/lib/supabase";
import {
  addDays, berlinDay, berlinTime, berlinToMs, confirmedTime, decimalHours, FORGOTTEN, formatDay, formatDuration, formatStamp,
  netTime, nextMonth, shiftDay, shiftHints, shiftTimes, toCsv, unconfirmed, type Shift,
} from "@/lib/logic";
import { refresh as refreshStore, SHIFT_COLUMNS, useStore, type Member } from "@/lib/store";
import PrintButton from "./PrintButton";
import { lateText, ShiftRow, statusOf } from "./ShiftList";
import { Button, Card, Field, Label, Notice, fieldClass, useNow } from "./ui";

type OfficeShift = Shift & { user_id: string };

const LIST = `user_id,${SHIFT_COLUMNS}`;
const PAGE = 500;

/** Alle Schichten eines Zeitraums; die Datenbank liefert höchstens 1000 Zeilen pro Abruf. */
async function loadShifts(from: string, to: string): Promise<OfficeShift[]> {
  const all: OfficeShift[] = [];
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase
      .from("st_shifts")
      .select(LIST)
      .gte("started_at", new Date(berlinToMs(from, "00:00")).toISOString())
      .lt("started_at", new Date(berlinToMs(to, "00:00")).toISOString())
      .order("started_at", { ascending: false })
      .order("id")
      .range(i, i + PAGE - 1);
    if (error) throw error;
    all.push(...(data as unknown as OfficeShift[]));
    if (data.length < PAGE) return all;
  }
}

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Office() {
  const { profile } = useStore();
  const now = useNow(30_000);
  const today = berlinDay(now);
  const company = profile!.company.name;
  const [members, setMembers] = useState<Member[]>([]);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [person, setPerson] = useState("");
  const [show, setShow] = useState<"all" | "unconfirmed" | "unchecked" | "hints">("all");
  // Mit Monat gespeichert, damit nie Zeiten unter dem falschen Monat stehen.
  const [loaded, setLoaded] = useState<{ month: string; list: OfficeShift[] } | null>(null);
  const [live, setLive] = useState<OfficeShift[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let current = true;
    Promise.all([
      // Zwei Tage Vorlauf für die Ruhezeit am Monatsersten.
      loadShifts(addDays(`${month}-01`, -2), nextMonth(month)),
      supabase.from("st_shifts").select(LIST).is("ended_at", null).neq("status", "void").order("started_at"),
      supabase.from("st_members").select("*").order("full_name"),
    ])
      .then(([list, running, team]) => {
        if (!current) return;
        if (running.error) throw running.error;
        if (team.error) throw team.error;
        setLoaded({ month, list });
        setLive(running.data as unknown as OfficeShift[]);
        setMembers(team.data);
        setFailed(false);
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [month, reload]);

  const refresh = useCallback(() => setReload((n) => n + 1), []);
  useEffect(() => {
    const id = setInterval(() => !document.hidden && refresh(), 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  const all = useMemo(() => (loaded?.month === month ? loaded.list : null), [loaded, month]);
  const byUser = useMemo(() => {
    const map = new Map<string, OfficeShift[]>();
    for (const s of all ?? []) map.set(s.user_id, [...(map.get(s.user_id) ?? []), s]);
    return map;
  }, [all]);
  const inMonth = (list: OfficeShift[]) => list.filter((s) => shiftDay(s).startsWith(month));

  // Auch ausgeschiedene Personen mit Stunden in diesem Monat; Name laut letzter Schicht.
  const people = [...byUser]
    .map(([id, list]) => ({ id, name: members.find((m) => m.user_id === id)?.full_name ?? list[0].worker_name, shifts: inMonth(list) }))
    .filter((p) => p.shifts.some((s) => s.status !== "void"))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
  const selected = people.filter((p) => !person || p.id === person);

  const shown = inMonth(all ?? []).filter(
    (s) =>
      (!person || s.user_id === person) &&
      (show === "all" ||
        (show === "unconfirmed" && (s.status === "open" || s.status === "returned")) ||
        (show === "unchecked" && s.status === "confirmed" && !s.checked_at) ||
        (show === "hints" && shiftHints(s, byUser.get(s.user_id)!).length > 0))
  );

  if (open) return <OfficeShiftView id={open} onBack={() => { setOpen(null); refresh(); }} />;

  function exportSums() {
    download(
      `Stunden-${month}.csv`,
      toCsv([
        ["Mitarbeiter", "Arbeitstage", "Stunden", "Stunden (dezimal)", "Noch nicht bestätigt"],
        ...selected.map((p) => {
          const time = confirmedTime(p.shifts);
          return [p.name, workDays(p.shifts), formatDuration(time), decimalHours(time), unconfirmed(p.shifts)];
        }),
      ])
    );
  }

  function exportShifts() {
    download(
      `Schichten-${month}.csv`,
      toCsv([
        ["Datum", "Mitarbeiter", "Von", "Bis", "Pause (Min.)", "Stunden", "Stunden (dezimal)", "Status", "Bestätigt am", "Hinweis", "Bemerkung"],
        ...[...shown].reverse().map((s) => {
          const counted = !!s.ended_at && s.break_min !== null && s.status !== "void";
          return [
            shiftDay(s), s.worker_name, berlinTime(Date.parse(s.started_at)), s.ended_at ? berlinTime(Date.parse(s.ended_at)) : "",
            s.break_min ?? "", counted ? formatDuration(netTime(s)) : "", counted ? decimalHours(netTime(s)) : "",
            statusOf(s)[0], s.confirmed_at && s.status !== "void" ? formatStamp(s.confirmed_at) : "",
            [lateText(s), ...shiftHints(s, byUser.get(s.user_id)!)].filter(Boolean).join("; "), s.note,
          ];
        }),
      ])
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Büro</h1>
      {failed && <Notice level="alert">Die Daten konnten nicht geladen werden. Es wird automatisch erneut versucht.</Notice>}

      <Card title={`Jetzt im Lager: ${live.length}`} icon={Radio}>
        {live.length ? (
          <ul className="divide-y divide-slate-200">
            {live.map((s) => {
              const ms = now - Date.parse(s.started_at);
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="font-bold">{s.worker_name}</span>
                  <span className={`text-right text-sm font-semibold tabular-nums ${ms > FORGOTTEN ? "text-red-700" : ""}`}>
                    {ms > FORGOTTEN ? `Feierabend vergessen? Seit ${formatStamp(s.started_at)}` : `seit ${berlinTime(Date.parse(s.started_at))} · ${formatDuration(ms)} Std.`}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-slate-600">{members.length < 2 ? "Noch keine Mitarbeiter. Unter „Team“ findest du den Firmencode zum Einladen." : "Gerade ist niemand eingestempelt."}</p>
        )}
      </Card>

      <Card title="Stunden im Monat" icon={Clock}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Monat" icon={CalendarDays} type="month" value={month} max={today.slice(0, 7)} onChange={(e) => /^\d{4}-\d{2}$/.test(e.target.value) && setMonth(e.target.value)} />
          <label className="block">
            <Label icon={User}>Mitarbeiter</Label>
            <select className={fieldClass} value={person} onChange={(e) => setPerson(e.target.value)}>
              <option value="">Alle</option>
              {[...new Map([...members.map((m) => [m.user_id, m.full_name] as const), ...people.map((p) => [p.id, p.name] as const)])].map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </label>
        </div>
        {all === null && !failed && <p className="mt-3 text-slate-600">Wird geladen …</p>}
        {all !== null && !selected.length && <p className="mt-3 text-slate-600">In diesem Monat gibt es keine Stunden.</p>}
        {!!selected.length && (
          <ul className="my-3 divide-y divide-slate-200">
            {selected.map((p) => {
              const missing = unconfirmed(p.shifts);
              return (
                <li key={p.id} className="flex items-baseline justify-between gap-3 py-2">
                  <span>
                    <span className="block font-bold">{p.name}</span>
                    <span className="text-sm text-slate-600">
                      {workDays(p.shifts)} Arbeitstage
                      {missing > 0 && <span className="font-semibold text-amber-800"> · {missing} noch nicht bestätigt</span>}
                    </span>
                  </span>
                  <span className="shrink-0 text-xl font-black tabular-nums">{formatDuration(confirmedTime(p.shifts))}</span>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex flex-wrap gap-2">
          <PrintButton sheets={selected.map((p) => ({ key: p.id, worker: p.name, company, month, shifts: p.shifts }))} />
          <Button small variant="light" onClick={exportSums} disabled={!selected.length}><Download size={18} aria-hidden /> Summen (Excel)</Button>
        </div>
        <p className="mt-2 text-sm text-slate-600">Gezählt werden nur bestätigte Schichten.</p>
      </Card>

      <Card title="Einzelne Schichten" icon={Files}>
        <label className="block">
          <Label icon={ListFilter}>Anzeigen</Label>
          <select className={fieldClass} value={show} onChange={(e) => setShow(e.target.value as typeof show)}>
            <option value="all">Alle Schichten</option>
            <option value="unconfirmed">Noch nicht bestätigt</option>
            <option value="unchecked">Bestätigt, noch nicht geprüft</option>
            <option value="hints">Mit Hinweis</option>
          </select>
        </label>
        <div className="my-3">
          <Button small variant="light" onClick={exportShifts} disabled={!shown.length}><Download size={18} aria-hidden /> Schichten (Excel)</Button>
        </div>
        {all !== null && !shown.length && <p className="text-slate-600">Hier gibt es keine Schichten.</p>}
        <ul className="divide-y divide-slate-200">
          {shown.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => { setOpen(s.id); window.scrollTo(0, 0); }} className="w-full py-3 text-left active:bg-slate-100">
                <ShiftRow shift={s} own={byUser.get(s.user_id)!} name={s.worker_name} />
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

const workDays = (list: Shift[]) => new Set(list.filter((s) => s.status === "confirmed").map(shiftDay)).size;

function OfficeShiftView({ id, onBack }: { id: string; onBack: () => void }) {
  const [shift, setShift] = useState<OfficeShift | null>(null);
  const [versions, setVersions] = useState<{ rev: number; created_at: string; snapshot: Shift }[]>([]);
  const [failed, setFailed] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [s, old] = await Promise.all([
      supabase.from("st_shifts").select(LIST).eq("id", id).single(),
      supabase.from("st_shift_versions").select("rev,created_at,snapshot").eq("shift_id", id).order("rev"),
    ]);
    if (s.error || old.error) return setFailed(true);
    setFailed(false);
    setShift(s.data as unknown as OfficeShift);
    setVersions(old.data);
  }, [id]);
  useEffect(() => void load(), [load]);

  async function call(fn: string, args: Record<string, unknown>, done?: string) {
    setBusy(true);
    const { error } = await supabase.rpc(fn, { p_id: id, ...args });
    setBusy(false);
    if (error) return void toast.error(error.code === "P0001" ? error.message : "Das hat nicht geklappt. Bitte erneut versuchen.");
    if (done) toast.success(done);
    setReason("");
    // Falls es eine eigene Schicht war, auch dort aktualisieren.
    void refreshStore();
    await load();
  }

  const earlier = versions.filter((v) => v.rev !== shift?.rev);

  return (
    <div className="space-y-4">
      <Button small variant="light" onClick={onBack}><ArrowLeft size={18} aria-hidden /> Zurück</Button>
      {failed && <Notice level="alert">Die Schicht konnte nicht geladen werden.</Notice>}
      {!shift && !failed && <p>Wird geladen …</p>}
      {shift && (
        <>
          <Card>
            <ShiftRow shift={shift} own={[shift]} name={shift.worker_name} />
            {shift.confirmed_at && shift.status === "confirmed" && <p className="mt-2 text-sm">Von {shift.worker_name} bestätigt am {formatStamp(shift.confirmed_at)}</p>}
          </Card>

          {!!earlier.length && (
            <Card title="Früher bestätigte Fassungen" icon={GitCompare}>
              <ul className="space-y-1 tabular-nums">
                {earlier.map((v) => (
                  <li key={v.rev}>{formatStamp(v.created_at)}: {formatDay(shiftDay(v.snapshot))}, {shiftTimes(v.snapshot)}, {v.snapshot.break_min} Min. Pause</li>
                ))}
              </ul>
            </Card>
          )}

          {shift.status === "confirmed" && (
            <Card title="Prüfung" icon={BadgeCheck}>
              {shift.checked_at ? (
                <div className="space-y-3">
                  <Notice level="ok">Geprüft von {shift.checked_by} am {formatStamp(shift.checked_at)}</Notice>
                  <Button small variant="light" disabled={busy} onClick={() => call("st_check_shift", { p_checked: false })}><Undo2 size={18} aria-hidden /> Prüfung aufheben</Button>
                </div>
              ) : (
                <Button disabled={busy} onClick={() => call("st_check_shift", { p_checked: true })}><BadgeCheck size={20} aria-hidden /> Als geprüft markieren</Button>
              )}
            </Card>
          )}

          {shift.status !== "void" && (
            <Card title="Stimmt etwas nicht?" icon={MessageSquare}>
              <div className="space-y-3">
                <Field label="Grund" hint="Den Grund sieht auch der Mitarbeiter." value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
                {shift.status === "confirmed" && (
                  <Button variant="light" disabled={busy || reason.trim().length < 3} onClick={() => call("st_return_shift", { p_reason: reason }, "Zur Korrektur zurückgegeben")}><Undo2 size={20} aria-hidden /> Zur Korrektur zurückgeben</Button>
                )}
                <Button variant="danger" disabled={busy || reason.trim().length < 3} onClick={() => confirm("Diese Schicht stornieren? Sie zählt dann nicht mehr. Das lässt sich nicht rückgängig machen.") && call("st_void_shift", { p_reason: reason }, "Storniert")}><CircleSlash size={20} aria-hidden /> Stornieren</Button>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
