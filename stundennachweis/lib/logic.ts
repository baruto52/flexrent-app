// Reine Rechenlogik des Stundennachweises – ohne React, Netzwerk oder Speicher.

export interface Shift {
  id: string;
  started_at: string;
  ended_at: string | null;
  break_min: number | null;
  note: string;
  start_late: boolean;
  end_late: boolean;
  status: "open" | "confirmed" | "returned" | "void";
  confirmed_at: string | null;
  reason: string | null;
  reason_by: string | null;
  checked_at: string | null;
  checked_by: string | null;
  /** 0 = der Server kennt die Schicht noch nicht. */
  rev: number;
  worker_name: string;
  company_name: string;
}

export const MIN = 60_000;
export const HOUR = 60 * MIN;
const TZ = "Europe/Berlin";

/** Läuft eine Schicht länger, wurde vermutlich der Feierabend vergessen. */
export const FORGOTTEN = 14 * HOUR;

// ------------------------------------------------------------ Datum & Uhrzeit

const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function parts(ms: number) {
  const p: Record<string, string> = {};
  for (const x of partsFmt.formatToParts(ms)) p[x.type] = x.value;
  return p;
}

/** Kalendertag in Deutschland, "JJJJ-MM-TT". */
export function berlinDay(ms: number): string {
  const p = parts(ms);
  return `${p.year}-${p.month}-${p.day}`;
}

export function berlinTime(ms: number): string {
  const p = parts(ms);
  return `${p.hour}:${p.minute}`;
}

/** Deutsche Ortszeit -> Zeitpunkt, inklusive Sommerzeit. */
export function berlinToMs(day: string, time: string): number {
  const wanted = Date.parse(`${day}T${time}:00Z`);
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const p = parts(guess);
    guess += wanted - Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
  }
  return guess;
}

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + n * 24 * HOUR).toISOString().slice(0, 10);
}

/** Erster Tag des Folgemonats zu "JJJJ-MM". */
export function nextMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
}

export function formatDay(day: string): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit", year: "numeric",
  }).format(Date.parse(`${day}T12:00:00Z`));
}

export function formatMonth(month: string): string {
  return new Intl.DateTimeFormat("de-DE", { timeZone: "UTC", month: "long", year: "numeric" })
    .format(Date.parse(`${month}-15T12:00:00Z`));
}

export function formatStamp(iso: string): string {
  return new Date(iso).toLocaleString("de-DE", { timeZone: TZ, dateStyle: "short", timeStyle: "short" });
}

export function formatDuration(ms: number): string {
  const min = Math.max(0, Math.floor(ms / MIN));
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
}

/** Stunden als Dezimalzahl für die Lohnabrechnung, z. B. 8,25. */
export const decimalHours = (ms: number) => (ms / HOUR).toFixed(2).replace(".", ",");

export const toMinute = (ms: number) => Math.floor(ms / MIN) * MIN;

// ------------------------------------------------------------------ Schichten

/** Eine Schicht gehört zu dem Tag, an dem sie begonnen hat. */
export const shiftDay = (s: Shift) => berlinDay(Date.parse(s.started_at));

export const isRunning = (s: Shift) => !s.ended_at && s.status !== "void";

/** Arbeitszeit ohne Pause. */
export function netTime(s: Shift): number {
  if (!s.ended_at) return 0;
  return Date.parse(s.ended_at) - Date.parse(s.started_at) - (s.break_min ?? 0) * MIN;
}

/** Nur bestätigte Schichten zählen als Stundennachweis. */
export const confirmedTime = (list: Shift[]) =>
  list.reduce((n, s) => n + (s.status === "confirmed" ? netTime(s) : 0), 0);

export const unconfirmed = (list: Shift[]) =>
  list.filter((s) => s.status === "open" || s.status === "returned").length;

export function shiftTimes(s: Shift): string {
  const from = berlinTime(Date.parse(s.started_at));
  if (!s.ended_at) return s.status === "void" ? from : `${from} – läuft`;
  const end = Date.parse(s.ended_at);
  return `${from} – ${berlinTime(end)}${berlinDay(end) === shiftDay(s) ? "" : " (Folgetag)"}`;
}

/** Zeiten von Hand: Liegt das Ende nicht nach dem Start, ist der Folgetag gemeint. */
export function manualTimes(day: string, from: string, to: string): { start: number; end: number } {
  const start = berlinToMs(day, from);
  const end = berlinToMs(day, to);
  return { start, end: end > start ? end : berlinToMs(addDays(day, 1), to) };
}

/** null = in Ordnung. */
export function checkTimes(id: string, start: number, end: number | null, own: Shift[], now: number): string | null {
  if (Number.isNaN(start) || (end !== null && Number.isNaN(end))) return "Bitte Datum und Uhrzeit eintragen.";
  if (start > now || (end ?? 0) > now) return "Die Uhrzeit liegt in der Zukunft.";
  if (end !== null && end <= start) return "Feierabend muss nach dem Start liegen.";
  const other = own.find((s) => {
    if (s.id === id || s.status === "void") return false;
    const to = s.ended_at ? Date.parse(s.ended_at) : Infinity;
    return start < to && Date.parse(s.started_at) < (end ?? Infinity);
  });
  return other ? `Überschneidet sich mit der Schicht vom ${formatDay(shiftDay(other))}, ${shiftTimes(other)}.` : null;
}

// -------------------------------------------------- Hinweise nach ArbZG §§ 3–5
// Hinweise, keine Rechtsprüfung.

/** Vorgeschriebene Pause in Minuten: über 6 Std. 30, über 9 Std. 45. */
export function neededBreak(gross: number, breakMin: number): number {
  const net = gross - breakMin * MIN;
  return net > 9 * HOUR ? 45 : net > 6 * HOUR ? 30 : 0;
}

/** `own` = alle Schichten derselben Person rund um diesen Tag. */
export function shiftHints(s: Shift, own: Shift[]): string[] {
  if (!s.ended_at || s.status === "void") return [];
  const out: string[] = [];
  const day = shiftDay(s);
  const start = Date.parse(s.started_at);
  if (s.break_min !== null) {
    const need = neededBreak(Date.parse(s.ended_at) - start, s.break_min);
    if (s.break_min < need) out.push(`Pause unter ${need} Minuten`);
  }
  const valid = own.filter((x) => x.status !== "void" && x.ended_at);
  const total = valid.filter((x) => shiftDay(x) === day).reduce((n, x) => n + netTime(x), 0);
  if (total > 10 * HOUR) out.push(`Über 10 Std. Arbeitszeit am Tag (${formatDuration(total)})`);
  const before = Math.max(...valid.filter((x) => x.id !== s.id && shiftDay(x) < day).map((x) => Date.parse(x.ended_at!)), -Infinity);
  if (start >= before && start - before < 11 * HOUR)
    out.push(`Nur ${formatDuration(start - before)} Std. Ruhezeit davor (11 Std. sind Pflicht)`);
  return out;
}

// ------------------------------------------------------------------ CSV-Export

export function toCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    let s = String(v);
    // Freitext darf in Excel nicht als Formel ausgeführt werden.
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
}
