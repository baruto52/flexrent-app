"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { AlarmClock, CalendarPlus, Moon, Pencil, Play, Trash2 } from "lucide-react";
import {
  addDays, berlinDay, berlinTime, checkTimes, confirmedTime, FORGOTTEN, formatDay, formatDuration, isRunning, shiftDay, toMinute,
} from "@/lib/logic";
import { addShift, changeShift, discardShift, ownShifts, useStore, type Entry } from "@/lib/store";
import InstallHint from "./InstallHint";
import Review, { TimesForm } from "./Review";
import { Button, Card, Notice, useNow } from "./ui";

const weekStart = (day: string) => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7));

export default function Stamp() {
  const { shifts } = useStore();
  const now = useNow();
  const [adding, setAdding] = useState(false);
  const today = berlinDay(now);

  const entries = ownShifts(shifts).map((s) => shifts[s.id]);
  const running = entries.find((e) => isRunning(e.doc));
  const pending = entries.filter((e) => e.doc.ended_at && (e.doc.status === "open" || e.doc.status === "returned"));
  const own = entries.map((e) => e.doc);
  const reviews = pending.map((e) => <Review key={e.doc.id} entry={e} />);

  if (adding)
    return (
      <Card title="Schicht nachtragen" icon={CalendarPlus}>
        <TimesForm submit="Weiter" onCancel={() => setAdding(false)} onSave={(start, end) => { addShift(start, end); setAdding(false); }} />
      </Card>
    );

  function begin() {
    const problem = checkTimes("", toMinute(Date.now()), null, own, Date.now());
    if (problem) toast.error(problem);
    else addShift(Date.now());
  }

  return (
    <div className="space-y-4">
      {/* Nach Feierabend zuerst bestätigen, sonst landet der nächste Tipp auf „Arbeit beginnen“. */}
      {!running && reviews}
      {running ? (
        <Running key={running.doc.id} entry={running} now={now} />
      ) : (
        <section className="rounded-2xl bg-white p-5 text-center shadow-sm ring-1 ring-slate-200">
          <p className="text-slate-600">{formatDay(today)}</p>
          <p className="text-5xl font-black tabular-nums">{berlinTime(now)}</p>
          <Button onClick={begin} className="mt-5 min-h-28 text-2xl"><Play size={32} aria-hidden /> Arbeit beginnen</Button>
        </section>
      )}

      {running && reviews}

      <Card title="Bestätigte Stunden">
        <dl className="grid grid-cols-2 gap-3">
          {([
            ["Heute", own.filter((s) => shiftDay(s) === today)],
            ["Diese Woche", own.filter((s) => shiftDay(s) >= weekStart(today))],
          ] as const).map(([label, list]) => (
            <div key={label}>
              <dt className="text-sm text-slate-600">{label}</dt>
              <dd className="text-2xl font-bold tabular-nums">{formatDuration(confirmedTime(list))}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Button variant="light" onClick={() => setAdding(true)}><CalendarPlus size={20} aria-hidden /> Vergessene Schicht nachtragen</Button>
      <InstallHint />
    </div>
  );
}

function Running({ entry, now }: { entry: Entry; now: number }) {
  const { doc, error } = entry;
  const { shifts } = useStore();
  const since = Date.parse(doc.started_at);
  const forgotten = now - since > FORGOTTEN;
  const [mode, setMode] = useState<null | "start" | "end">(null);

  function finish() {
    const end = toMinute(Date.now());
    if (end <= since) return void toast.error("Die Schicht hat gerade erst begonnen. Bitte eine Minute warten.");
    const problem = checkTimes(doc.id, since, end, ownShifts(shifts), Date.now());
    if (problem) return void toast.error(problem);
    changeShift(doc.id, { ended_at: new Date(end).toISOString() });
    window.scrollTo(0, 0);
  }

  async function discard() {
    if (!confirm("Den Start verwerfen? Er zählt dann nicht mehr.")) return;
    const problem = await discardShift(doc.id, "Versehentlich gestartet");
    if (problem) toast.error(problem);
  }

  if (mode)
    return (
      <Card title={mode === "start" ? "Start korrigieren" : "Feierabend nachtragen"} icon={Pencil}>
        <TimesForm
          // Beim Nachtragen des Feierabends ist die Schicht für das Formular schon beendet.
          shift={mode === "start" ? doc : { ...doc, ended_at: doc.started_at }}
          submit="Speichern"
          onCancel={() => setMode(null)}
          onSave={(start, end) => {
            changeShift(doc.id, { started_at: new Date(start).toISOString(), ended_at: end === null ? null : new Date(end).toISOString() });
            setMode(null);
          }}
        />
      </Card>
    );

  return (
    <section className="space-y-4">
      {error && <Notice level="alert">{error}</Notice>}
      {forgotten && (
        <Card title="Feierabend vergessen?" icon={AlarmClock}>
          <p className="mb-3">Deine Schicht läuft seit {formatDay(shiftDay(doc))}, {berlinTime(since)} Uhr. Trage ein, wann du wirklich Feierabend hattest.</p>
          <Button onClick={() => setMode("end")}><Pencil size={20} aria-hidden /> Feierabend nachtragen</Button>
        </Card>
      )}
      <div className="rounded-2xl bg-slate-900 p-5 text-center text-white">
        <p className="font-semibold text-brand">Du arbeitest seit {berlinTime(since)} Uhr</p>
        <p className="text-6xl font-black tabular-nums">{formatDuration(now - since)}</p>
        <p className="text-sm text-slate-300">Stunden, Pause noch nicht abgezogen</p>
        {!forgotten && <Button variant="stop" onClick={finish} className="mt-5 min-h-28 text-2xl"><Moon size={32} aria-hidden /> Feierabend</Button>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button small variant="light" onClick={() => setMode("start")}><Pencil size={18} aria-hidden /> Start korrigieren</Button>
        <Button small variant="danger" onClick={discard}><Trash2 size={18} aria-hidden /> Versehentlich gestartet</Button>
      </div>
    </section>
  );
}
