"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { berlinDay, confirmedTime, formatDuration, formatMonth, shiftDay, unconfirmed } from "@/lib/logic";
import { ownShifts, useStore } from "@/lib/store";
import PrintButton from "./PrintButton";
import { ShiftRow } from "./ShiftList";
import { Card, Field, Notice } from "./ui";

/** Eigene Stunden nach Monat. */
export default function Hours() {
  const { shifts, profile } = useStore();
  const today = berlinDay(Date.now());
  const [month, setMonth] = useState(today.slice(0, 7));
  const own = ownShifts(shifts);
  const list = own.filter((s) => shiftDay(s).startsWith(month));
  const open = unconfirmed(list);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Meine Stunden</h1>
      <Card>
        <Field label="Monat" icon={CalendarDays} type="month" value={month} max={today.slice(0, 7)} onChange={(e) => /^\d{4}-\d{2}$/.test(e.target.value) && setMonth(e.target.value)} />
        <p className="mt-4 text-slate-600">{formatMonth(month)}, bestätigt</p>
        <p className="mb-3 text-4xl font-black tabular-nums">{formatDuration(confirmedTime(list))} <span className="text-lg">Stunden</span></p>
        {open > 0 && <div className="mb-3"><Notice level="warn">{open === 1 ? "1 Schicht fehlt" : `${open} Schichten fehlen`} noch in der Summe. Bestätige sie unter „Stempeln“.</Notice></div>}
        <PrintButton sheets={list.length ? [{ key: "me", worker: profile!.member.full_name, company: profile!.company.name, month, shifts: list }] : []} />
      </Card>
      {list.length ? (
        <ul className="divide-y divide-slate-200 rounded-2xl bg-white px-4 shadow-sm ring-1 ring-slate-200">
          {list.map((s) => <li key={s.id} className="py-3"><ShiftRow shift={s} own={own} /></li>)}
        </ul>
      ) : (
        <p className="text-slate-600">In diesem Monat gibt es keine Schichten.</p>
      )}
    </div>
  );
}
