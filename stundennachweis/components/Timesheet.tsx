import { confirmedTime, formatDay, formatDuration, formatMonth, formatStamp, netTime, shiftDay, shiftTimes, unconfirmed, type Shift } from "@/lib/logic";
import { lateText, statusOf } from "./ShiftList";

export interface Sheet {
  key: string;
  worker: string;
  company: string;
  month: string;
  shifts: Shift[];
}

/** Monatsnachweis einer Person zum Drucken. Stornierte Schichten fehlen. */
export default function Timesheet({ worker, company, month, shifts }: Omit<Sheet, "key">) {
  const list = shifts.filter((s) => s.status !== "void").sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));
  const open = unconfirmed(list);
  return (
    <article className="st-sheet text-sm text-black">
      <header className="mb-4 border-b-2 border-black pb-2">
        <h1 className="text-xl font-black">Stundennachweis {formatMonth(month)}</h1>
        <p><strong>{worker}</strong> · {company}</p>
      </header>
      <table className="w-full border-collapse text-left tabular-nums">
        <thead>
          <tr className="border-b border-black">
            {["Tag", "Von – bis", "Pause", "Stunden", "Bestätigt", "Bemerkung"].map((h) => <th key={h} className="py-1 pr-3">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {list.map((s) => (
            <tr key={s.id} className="border-b border-slate-300 align-top">
              <td className="whitespace-nowrap py-1 pr-3">{formatDay(shiftDay(s))}</td>
              <td className="py-1 pr-3">{shiftTimes(s)}</td>
              <td className="whitespace-nowrap py-1 pr-3">{s.break_min === null ? "–" : `${s.break_min} Min.`}</td>
              <td className="py-1 pr-3 font-bold">{s.status === "confirmed" ? formatDuration(netTime(s)) : "–"}</td>
              <td className="py-1 pr-3">{s.confirmed_at ? formatStamp(s.confirmed_at) : statusOf(s)[0]}</td>
              <td className="break-words py-1">{[lateText(s), s.note].filter(Boolean).join(" · ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <footer className="mt-4">
        <p className="text-lg font-black">Summe: {formatDuration(confirmedTime(list))} Stunden</p>
        {open > 0 && <p>{open === 1 ? "1 Schicht ist" : `${open} Schichten sind`} noch nicht bestätigt und nicht in der Summe enthalten.</p>}
        <p className="mt-1">„Bestätigt“ ist der Zeitpunkt, zu dem {worker} die Zeiten in der App bestätigt hat.</p>
        <div className="mt-16 grid grid-cols-2 gap-10">
          {["Unterschrift Mitarbeiter", "Unterschrift Büro"].map((t) => <p key={t} className="border-t border-black pt-1">{t}</p>)}
        </div>
      </footer>
    </article>
  );
}
