"use client";

import { useState } from "react";
import { Briefcase, Coffee, Hourglass, Pencil, Truck, type LucideIcon } from "lucide-react";
import {
  ACTIVITY_LABEL, addDays, berlinDay, berlinTime, berlinToMs, currentActivity, driveState, emptyDay,
  formatDay, formatDuration, hints, isRunning, openLeg, segments, totals, checkEvents,
  type Activity, type DayDoc,
} from "@/lib/fahrtenbuch/logic";
import { endLate, rollOver, withEvent, withLeg, withLegClosed } from "@/lib/fahrtenbuch/actions";
import { updateDay, useFahrtenbuch } from "@/lib/fahrtenbuch/store";
import DayEditor from "./DayEditor";
import DayView from "./DayView";
import { ArrivalForm, StartLegForm } from "./LegForm";
import { ACTIVITY_COLOR, Button, Card, Notice, useNow } from "./ui";

const BUTTONS: { type: Activity; icon: LucideIcon; sub: string }[] = [
  { type: "lenken", icon: Truck, sub: "Ich fahre" },
  { type: "arbeit", icon: Briefcase, sub: "Laden, Prüfen …" },
  { type: "pause", icon: Coffee, sub: "Freie Zeit" },
  { type: "bereitschaft", icon: Hourglass, sub: "Warten auf Abruf" },
];

export default function Today() {
  const { days } = useFahrtenbuch();
  const now = useNow();
  const today = berlinDay(now);

  const unfinished = Object.values(days)
    .map((e) => e.doc)
    .filter((d) => d.day < today && d.status !== "submitted" && isRunning(d))
    .sort((a, b) => a.day.localeCompare(b.day))[0];

  if (days[today]?.conflict) return <DayView day={today} />;
  if (unfinished)
    return days[unfinished.day].conflict ? <DayView day={unfinished.day} /> : <Unfinished key={unfinished.day} doc={unfinished} today={today} />;

  return <Shift key={today} doc={days[today]?.doc ?? emptyDay(today)} now={now} />;
}

function Unfinished({ doc, today }: { doc: DayDoc; today: string }) {
  const { days } = useFahrtenbuch();
  const [mode, setMode] = useState<"ask" | "over" | "end">("ask");
  const next = days[today]?.doc;
  const canContinue = addDays(doc.day, 1) === today && !next?.events.length && next?.status !== "submitted";
  const leg = openLeg(doc);

  return (
    <Card title={`${formatDay(doc.day)}: Feierabend fehlt`}>
      {mode === "ask" && (
        <div className="space-y-3">
          <p>Am Vortag lief zuletzt „{ACTIVITY_LABEL[currentActivity(doc)!]}“. Was stimmt?</p>
          <Button onClick={() => setMode("end")}>Ich hatte Feierabend</Button>
          {canContinue && (
            <Button variant="light" onClick={() => (leg ? setMode("over") : rollOver(doc, null))}>
              Meine Schicht läuft noch
            </Button>
          )}
        </div>
      )}
      {mode === "over" && (
        <>
          <p className="mb-4">Um Mitternacht beginnt ein neues Blatt. Bitte Stand und Ort um 24 Uhr eintragen.</p>
          <ArrivalForm leg={leg} submit="Weiter mit neuem Blatt" onCancel={() => setMode("ask")} onSubmit={(a) => rollOver(doc, a)} />
        </>
      )}
      {mode === "end" && (
        <ArrivalForm
          leg={leg}
          withTime
          submit="Feierabend nachtragen"
          onCancel={() => setMode("ask")}
          onSubmit={(a, time) => {
            const t = new Date(berlinToMs(doc.day, time)).toISOString();
            const problem = checkEvents(doc.day, [...doc.events, { t, type: "ende" }], Date.now());
            if (t <= doc.events[doc.events.length - 1].t)
              return `Die letzte Tätigkeit begann erst um ${berlinTime(Date.parse(doc.events[doc.events.length - 1].t))} Uhr.`;
            if (problem) return problem;
            endLate(doc, time, a);
          }}
        />
      )}
    </Card>
  );
}

type Dialog = null | "start" | "leg" | "arrive" | "finish" | "edit";

function Shift({ doc, now }: { doc: DayDoc; now: number }) {
  const { days } = useFahrtenbuch();
  const [dialog, setDialog] = useState<Dialog>(null);
  const leg = openLeg(doc);
  const running = isRunning(doc);
  const yesterday = days[addDays(doc.day, -1)]?.doc;
  const change = (f: (d: DayDoc) => DayDoc) => {
    updateDay(doc.day, f);
    setDialog(null);
  };
  const close = () => setDialog(null);

  if (dialog === "edit") return <DayEditor doc={doc} onDone={close} />;

  if (dialog === "start" || dialog === "leg")
    return (
      <Card title="Neue Fahrt">
        <StartLegForm
          submit="Losfahren"
          onCancel={close}
          onSubmit={(l) => change((d) => withEvent(withLeg(d, l), "lenken", Date.now()))}
        />
      </Card>
    );

  if (dialog === "arrive")
    return (
      <Card title="Fahrt abschließen">
        <ArrivalForm
          leg={leg}
          submit="Angekommen"
          onCancel={close}
          onSubmit={(a) =>
            change((d) => {
              const closed = withLegClosed(d, a!.place, a!.km);
              // Wer angekommen ist, lenkt nicht mehr.
              return currentActivity(d) === "lenken" ? withEvent(closed, "arbeit", Date.now()) : closed;
            })
          }
        />
      </Card>
    );

  if (dialog === "finish")
    return (
      <Card title="Feierabend">
        <ArrivalForm
          leg={leg}
          submit="Feierabend eintragen"
          onCancel={close}
          onSubmit={(a) => {
            const next = withEvent(a ? withLegClosed(doc, a.place, a.km) : doc, "ende", Date.now());
            if (currentActivity(next) !== "ende") return "Die Schicht hat gerade erst begonnen. Bitte eine Minute warten.";
            change(() => next);
          }}
        />
      </Card>
    );

  if (!running) {
    const started = !!doc.events.length || doc.kind === "free" || !!doc.legs.length;
    const begin = doc.status !== "submitted" && doc.kind !== "free" && (
          <Card title={started ? "Weiterarbeiten" : "Schicht beginnen"}>
            <div className="space-y-3">
              <Button variant={started ? "light" : "primary"} onClick={() => setDialog("start")}>
                <Truck size={22} aria-hidden /> Losfahren
              </Button>
              <Button variant="light" onClick={() => change((d) => withEvent(d, "arbeit", Date.now()))}>
                <Briefcase size={22} aria-hidden /> Mit anderer Arbeit beginnen
              </Button>
              {!started && (
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button small variant="light" onClick={() => setDialog("edit")}>
                    Von Hand nachtragen
                  </Button>
                  <Button small variant="light" onClick={() => change((d) => ({ ...d, kind: "free" }))}>
                    Heute kein Fahrdienst
                  </Button>
                </div>
              )}
            </div>
          </Card>
    );
    return started ? <DayView day={doc.day}>{begin}</DayView> : begin;
  }

  const activity = currentActivity(doc) as Activity;
  const list = segments(doc.events, now);
  const sum = totals(list);
  const drive = driveState([...(yesterday?.events ?? []), ...doc.events], now);
  const since = list[list.length - 1].start;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl p-5 text-white" style={{ background: ACTIVITY_COLOR[activity] }}>
        <p className="font-semibold">Seit {berlinTime(since)} Uhr</p>
        <h2 className="text-3xl font-black">{ACTIVITY_LABEL[activity]}</h2>
        <p className="mt-1 text-5xl font-black tabular-nums">{formatDuration(now - since)}</p>
      </section>

      {hints(drive).map((h) => (
        <Notice key={h.text} level={h.level}>
          {h.text}
        </Notice>
      ))}

      <div className="grid grid-cols-2 gap-3">
        {BUTTONS.map(({ type, icon: Icon, sub }) => {
          const active = type === activity;
          return (
            <button
              key={type}
              type="button"
              aria-pressed={active}
              disabled={active}
              onClick={() =>
                type === "lenken" && !leg ? setDialog("leg") : change((d) => withEvent(d, type, Date.now()))
              }
              className={`flex min-h-28 flex-col items-start justify-between rounded-2xl p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-900
                ${active ? "text-white" : "bg-white ring-1 ring-slate-300 active:bg-slate-100"}`}
              style={active ? { background: ACTIVITY_COLOR[type] } : undefined}
            >
              <Icon size={28} aria-hidden style={active ? undefined : { color: ACTIVITY_COLOR[type] }} />
              <span>
                <span className="block text-lg font-bold leading-tight">{ACTIVITY_LABEL[type]}</span>
                <span className="block text-sm">{sub}</span>
              </span>
            </button>
          );
        })}
      </div>

      {leg ? (
        <Card title={`Fahrt mit ${leg.plate}`}>
          <p className="break-words">
            Ab {leg.startPlace}, {leg.startKm.toLocaleString("de-DE")} km
            {leg.purpose && ` · ${leg.purpose}`}
          </p>
          <Button variant="light" className="mt-3" onClick={() => setDialog("arrive")}>
            Fahrt abschließen
          </Button>
        </Card>
      ) : null}

      <Card
        title="Heute bisher"
        action={
          <Button small variant="light" onClick={() => setDialog("edit")}>
            <Pencil size={16} aria-hidden /> Korrigieren
          </Button>
        }
      >
        <dl className="grid grid-cols-2 gap-3">
          {(
            [
              ["Lenkzeit heute", sum.lenken],
              ["Lenkzeit seit der Pause", drive.sinceBreak],
              ["Arbeitszeit gesamt", sum.lenken + sum.arbeit + sum.bereitschaft],
              ["Pause", sum.pause],
            ] as const
          ).map(([label, ms]) => (
            <div key={label}>
              <dt className="text-sm text-slate-600">{label}</dt>
              <dd className="text-2xl font-bold tabular-nums">{formatDuration(ms)}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Button variant="dark" onClick={() => setDialog("finish")}>
        Feierabend
      </Button>
    </div>
  );
}
