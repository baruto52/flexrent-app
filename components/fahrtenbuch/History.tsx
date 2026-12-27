"use client";

import { useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { addDays, berlinDay, formatDay, formatDuration, kmTotal, segments, totals } from "@/lib/fahrtenbuch/logic";
import { useFahrtenbuch, type Entry } from "@/lib/fahrtenbuch/store";
import DayView from "./DayView";
import PrintButton from "./PrintButton";
import { Button, Card, useNow } from "./ui";

/** Heute plus die 28 vorangegangenen Tage – der Zeitraum einer Kontrolle. */
const CHECK_DAYS = 28;

function status(e?: Entry): [string, string] {
  if (!e || (!e.doc.events.length && e.doc.kind === "work" && !e.doc.legs.length)) return ["Kein Eintrag", "text-slate-600"];
  if (e.conflict) return ["Bitte prüfen", "text-red-700"];
  if (e.doc.status === "returned") return ["Zurückgegeben", "text-red-700"];
  if (e.doc.status === "open") return ["Nicht abgegeben", "text-amber-800"];
  return e.dirty ? ["Wartet auf Netz", "text-amber-800"] : ["Abgegeben", "text-green-800"];
}

export default function History() {
  const { days, profile } = useFahrtenbuch();
  const now = useNow(60_000);
  const [open, setOpen] = useState<string | null>(null);
  const today = berlinDay(now);

  if (open)
    return (
      <div className="space-y-4">
        <Button small variant="light" onClick={() => setOpen(null)}>
          <ArrowLeft size={18} aria-hidden /> Alle Tage
        </Button>
        <h1 className="text-2xl font-black">{formatDay(open, true)}</h1>
        <DayView key={open} day={open} />
      </div>
    );

  const list = Array.from({ length: CHECK_DAYS + 1 }, (_, i) => addDays(today, -i));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Verlauf und Kontrolle</h1>
      <Card>
        <p className="mb-3">Bei einer Kontrolle: Tag antippen und zeigen, oder alle Blätter der letzten 28 Tage als PDF ausgeben. Das geht auch ohne Netz.</p>
        <PrintButton
          label="Alle Blätter drucken / PDF"
          company={profile!.company.name}
          load={() =>
            list
              .filter((d) => status(days[d])[0] !== "Kein Eintrag")
              .map((d) => ({ doc: days[d].doc, driver: profile!.member.full_name }))
          }
        />
      </Card>
      <ul className="divide-y divide-slate-200 rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        {list.map((d) => {
          const e = days[d];
          const [text, tone] = status(e);
          const sum = e?.doc.events.length ? totals(segments(e.doc.events, now)) : null;
          return (
            <li key={d}>
              <button type="button" onClick={() => setOpen(d)} className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left active:bg-slate-100">
                <span className="grow">
                  <span className="block font-bold">{d === today ? "Heute" : formatDay(d)}</span>
                  <span className="block text-sm text-slate-600">
                    {e?.doc.kind === "free"
                      ? "Kein Fahrdienst"
                      : sum && `${formatDuration(sum.lenken)} Std. gelenkt · ${kmTotal(e.doc.legs).toLocaleString("de-DE")} km`}
                  </span>
                </span>
                <span className={`text-sm font-bold ${tone}`}>{text}</span>
                <ChevronRight size={18} aria-hidden className="text-slate-500" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
