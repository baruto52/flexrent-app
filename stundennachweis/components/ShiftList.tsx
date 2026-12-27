"use client";

import { BadgeCheck, CircleCheck, CircleSlash, PenLine, Play, Undo2, type LucideIcon } from "lucide-react";
import { formatDay, formatDuration, netTime, shiftDay, shiftHints, shiftTimes, type Shift } from "@/lib/logic";

export function statusOf(s: Shift): [string, string, LucideIcon] {
  if (s.status === "void") return ["Storniert", "text-slate-600", CircleSlash];
  if (s.status === "returned") return ["Zur Korrektur", "text-red-700", Undo2];
  if (s.checked_at) return ["Geprüft", "text-green-800", BadgeCheck];
  if (s.status === "confirmed") return ["Bestätigt", "text-green-800", CircleCheck];
  return s.ended_at ? ["Nicht bestätigt", "text-amber-800", PenLine] : ["Läuft", "text-slate-900", Play];
}

export const lateText = (s: Shift) =>
  s.start_late && s.end_late ? "Start und Feierabend nachgetragen"
    : s.start_late ? "Start nachgetragen"
      : s.end_late ? "Feierabend nachgetragen" : "";

export function ShiftRow({ shift: s, own, name }: { shift: Shift; own: Shift[]; name?: string }) {
  const [text, tone, Icon] = statusOf(s);
  return (
    <>
      <span className="flex justify-between gap-3">
        <span className="font-bold">{formatDay(shiftDay(s))}{name && ` · ${name}`}</span>
        <span className={`flex shrink-0 items-center gap-1 text-sm font-bold ${tone}`}><Icon size={18} aria-hidden /> {text}</span>
      </span>
      <span className={`block tabular-nums ${s.status === "void" ? "line-through" : ""}`}>
        {shiftTimes(s)}
        {s.break_min !== null && ` · ${s.break_min} Min. Pause`}
        {s.break_min !== null && s.ended_at && <strong> · {formatDuration(netTime(s))} Std.</strong>}
      </span>
      {lateText(s) && <span className="block text-sm text-slate-600">{lateText(s)}</span>}
      {s.note && <span className="block break-words text-sm text-slate-600">„{s.note}“</span>}
      {(s.status === "void" || s.status === "returned") && <span className="block break-words text-sm text-slate-600">Grund: {s.reason} ({s.reason_by})</span>}
      {shiftHints(s, own).map((h) => <span key={h} className="block text-sm font-semibold text-amber-800">{h}</span>)}
    </>
  );
}
