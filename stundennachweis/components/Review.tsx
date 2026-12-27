"use client";

import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { BadgeCheck, CalendarDays, Check, Clock, Coffee, MessageSquare, Pencil, Play, Trash2 } from "lucide-react";
import {
  berlinDay, berlinTime, berlinToMs, checkTimes, FORGOTTEN, formatDay, formatDuration, isRunning, manualTimes, MIN, netTime, neededBreak,
  shiftDay, shiftTimes, type Shift,
} from "@/lib/logic";
import { changeShift, discardShift, ownShifts, useStore, type Entry } from "@/lib/store";
import { Button, Card, Field, Label, Notice } from "./ui";

const BREAKS = [0, 15, 30, 45, 60];

/** Tag, Von und Bis von Hand eintragen. */
export function TimesForm({ shift, submit, onSave, onCancel }: {
  shift?: Shift;
  submit: string;
  onSave: (start: number, end: number | null) => void;
  onCancel: () => void;
}) {
  const { shifts } = useStore();
  const running = !!shift && !shift.ended_at;
  const today = berlinDay(Date.now());
  const [day, setDay] = useState(shift ? shiftDay(shift) : today);
  const [from, setFrom] = useState(shift ? berlinTime(Date.parse(shift.started_at)) : "");
  const [to, setTo] = useState(shift?.ended_at ? berlinTime(Date.parse(shift.ended_at)) : "");
  const [error, setError] = useState("");

  const complete = day && from && to;
  const overnight = !!complete && to <= from;

  function save(e: FormEvent) {
    e.preventDefault();
    const start = berlinToMs(day, from);
    const end = running ? null : manualTimes(day, from, to).end;
    const problem = checkTimes(shift?.id ?? "", start, end, ownShifts(shifts), Date.now());
    if (problem) setError(problem);
    else onSave(start, end);
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <Field label="Tag" icon={CalendarDays} type="date" required max={today} value={day} onChange={(e) => setDay(e.target.value)} />
      <div className={running ? "" : "grid grid-cols-2 gap-3"}>
        <Field label="Angefangen um" icon={Clock} type="time" required value={from} onChange={(e) => setFrom(e.target.value)} />
        {!running && <Field label="Feierabend um" icon={Clock} type="time" required value={to} onChange={(e) => setTo(e.target.value)} />}
      </div>
      {!running && overnight && <p className="text-sm text-slate-600">Feierabend war am nächsten Tag.</p>}
      {error && <Notice level="alert">{error}</Notice>}
      <Button type="submit"><Check size={20} aria-hidden /> {submit}</Button>
      <Button variant="light" onClick={onCancel}>Abbrechen</Button>
    </form>
  );
}

/** Beendete Schicht prüfen, Pause angeben und bestätigen. */
export default function Review({ entry }: { entry: Entry }) {
  const { doc, error } = entry;
  const { shifts } = useStore();
  const [edit, setEdit] = useState(false);
  const [pause, setPause] = useState<number | null>(doc.break_min);
  const [other, setOther] = useState(doc.break_min !== null && !BREAKS.includes(doc.break_min));
  const [note, setNote] = useState(doc.note);

  const gross = Date.parse(doc.ended_at!) - Date.parse(doc.started_at);
  const own = ownShifts(shifts);
  const need = pause === null ? 0 : neededBreak(gross, pause);
  const tooLong = pause !== null && pause * MIN >= gross;
  const latest = own.find((s) => s.status !== "void")?.id === doc.id;
  const canResume = latest && doc.status === "open" && !own.some(isRunning) && Date.now() - Date.parse(doc.started_at) < FORGOTTEN;

  if (edit)
    return (
      <Card title="Zeiten korrigieren" icon={Pencil}>
        <TimesForm
          shift={doc}
          submit="Zeiten speichern"
          onCancel={() => setEdit(false)}
          onSave={(start, end) => {
            changeShift(doc.id, { started_at: new Date(start).toISOString(), ended_at: new Date(end!).toISOString() });
            setEdit(false);
          }}
        />
      </Card>
    );

  async function discard() {
    if (!confirm("Diese Schicht verwerfen? Sie zählt dann nicht mehr.")) return;
    const problem = await discardShift(doc.id, "Vom Mitarbeiter verworfen");
    if (problem) toast.error(problem);
  }

  return (
    <Card title="Stimmt das so?" icon={BadgeCheck}>
      <div className="space-y-4">
        {doc.status === "returned" && <Notice level="warn">Das Büro ({doc.reason_by}) bittet um Korrektur: {doc.reason}</Notice>}
        {error && <Notice level="alert">{error}</Notice>}
        <div>
          <p className="text-slate-600">{formatDay(shiftDay(doc))}</p>
          <p className="text-3xl font-black tabular-nums">{shiftTimes(doc)}</p>
        </div>

        <fieldset>
          <legend><Label icon={Coffee}>Wie lange hattest du Pause?</Label></legend>
          <div className="grid grid-cols-3 gap-2">
            {BREAKS.map((m) => {
              const on = !other && pause === m;
              return (
                <Button key={m} small variant={on ? "dark" : "light"} aria-pressed={on} onClick={() => { setOther(false); setPause(m); }}>
                  {m === 0 ? "Keine" : `${m} Min.`}
                </Button>
              );
            })}
            <Button small variant={other ? "dark" : "light"} aria-pressed={other} onClick={() => { setOther(true); setPause(null); }}>Andere</Button>
          </div>
          {other && (
            <div className="mt-3">
              <Field label="Pause in Minuten" type="number" inputMode="numeric" min={0} max={600} step={1} value={pause ?? ""} onChange={(e) => setPause(/^\d{1,3}$/.test(e.target.value) ? Math.min(600, Number(e.target.value)) : null)} />
            </div>
          )}
        </fieldset>

        {tooLong && <Notice level="alert">Die Pause ist länger als die Schicht.</Notice>}
        {!tooLong && pause !== null && pause < need && (
          <Notice level="warn">Vorgeschrieben sind hier {need} Minuten Pause. Trage trotzdem ein, was wirklich war.</Notice>
        )}

        <Field label="Bemerkung (freiwillig)" icon={MessageSquare} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />

        {pause !== null && !tooLong && (
          <p className="text-lg">Arbeitszeit: <strong className="tabular-nums">{formatDuration(netTime({ ...doc, break_min: pause }))} Stunden</strong></p>
        )}
        <Button
          disabled={pause === null || tooLong}
          onClick={() => {
            changeShift(doc.id, { break_min: pause, note: note.trim(), status: "confirmed", confirmed_at: new Date().toISOString() });
            toast.success("Bestätigt");
          }}
        >
          <BadgeCheck size={22} aria-hidden /> Ja, stimmt – bestätigen
        </Button>
        {pause === null && <p className="text-center text-sm text-slate-600">Bitte zuerst die Pause wählen.</p>}
        <div className="flex flex-wrap gap-2">
          <Button small variant="light" onClick={() => setEdit(true)}><Pencil size={18} aria-hidden /> Zeiten korrigieren</Button>
          {canResume && (
            <Button small variant="light" onClick={() => changeShift(doc.id, { ended_at: null, break_min: null })}><Play size={18} aria-hidden /> Ich arbeite noch</Button>
          )}
          <Button small variant="danger" onClick={discard}><Trash2 size={18} aria-hidden /> Verwerfen</Button>
        </div>
      </div>
    </Card>
  );
}
