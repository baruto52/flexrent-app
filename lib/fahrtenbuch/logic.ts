// Reine Rechenlogik des Fahrtenbuchs – ohne React, Netzwerk oder Speicher.

export type Activity = "lenken" | "arbeit" | "bereitschaft" | "pause";
export type EventType = Activity | "ende";

/** Ein Eintrag gilt, bis der nächste beginnt. "ende" = Ruhezeit beginnt. */
export interface DayEvent {
  t: string;
  type: EventType;
  /** Uhrzeit wurde von Hand gesetzt statt per Knopfdruck erfasst. */
  manual?: boolean;
}

export interface Leg {
  id: string;
  vehicleId: string | null;
  plate: string;
  startPlace: string;
  startKm: number;
  endPlace: string;
  endKm: number | null;
  purpose: string;
}

export interface DayDoc {
  day: string;
  kind: "work" | "free";
  events: DayEvent[];
  legs: Leg[];
  note: string;
  signature: string | null;
  status: "open" | "submitted" | "returned";
  return_reason: string | null;
  submitted_at: string | null;
  rev: number;
}

export const ACTIVITY_LABEL: Record<EventType, string> = {
  lenken: "Lenken",
  arbeit: "Andere Arbeit",
  bereitschaft: "Bereitschaft",
  pause: "Pause",
  ende: "Feierabend",
};

const MIN = 60_000;
export const HOUR = 60 * MIN;
const TZ = "Europe/Berlin";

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
    const shown = Date.parse(
      `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`
    );
    guess += wanted - shown;
  }
  return guess;
}

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + n * 24 * HOUR)
    .toISOString()
    .slice(0, 10);
}

export const dayStart = (day: string) => berlinToMs(day, "00:00");
export const dayEnd = (day: string) => dayStart(addDays(day, 1));

export function formatDay(day: string, long = false): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "UTC",
    weekday: long ? "long" : "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(Date.parse(`${day}T12:00:00Z`));
}

export function formatDuration(ms: number): string {
  const min = Math.max(0, Math.floor(ms / MIN));
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
}

// ------------------------------------------------------------------ Zeitstrahl

export interface Segment {
  type: EventType;
  start: number;
  end: number;
  /** Index in events, null = automatisch ergänzte Ruhezeit. */
  index: number | null;
}

/** Abschnitte eines Tages; ein laufender Abschnitt endet bei `now`. */
export function segments(events: DayEvent[], now: number): Segment[] {
  return events.map((e, index) => {
    const start = Date.parse(e.t);
    const next = events[index + 1];
    return {
      type: e.type,
      start,
      end: next ? Date.parse(next.t) : Math.max(start, now),
      index,
    };
  });
}

/** Voller Kalendertag 0–24 Uhr mit Ruhezeit davor und danach. */
export function fullDay(doc: DayDoc, now: number): Segment[] {
  const from = dayStart(doc.day);
  const to = Math.min(dayEnd(doc.day), Math.max(now, from));
  if (!doc.events.length) return [{ type: "ende", start: from, end: to, index: null }];
  const list = segments(doc.events, to);
  if (list[0].start > from)
    list.unshift({ type: "ende", start: from, end: list[0].start, index: null });
  return list;
}

export type Totals = Record<EventType, number>;

export function totals(list: Segment[]): Totals {
  const sum: Totals = { lenken: 0, arbeit: 0, bereitschaft: 0, pause: 0, ende: 0 };
  for (const s of list) sum[s.type] += s.end - s.start;
  return sum;
}

export function kmTotal(legs: Leg[]): number {
  return legs.reduce((n, l) => n + (l.endKm === null ? 0 : l.endKm - l.startKm), 0);
}

export const currentActivity = (doc?: DayDoc): EventType | null =>
  doc?.events.length ? doc.events[doc.events.length - 1].type : null;

export const isRunning = (doc?: DayDoc): boolean => {
  const a = currentActivity(doc);
  return a !== null && a !== "ende";
};

export const openLeg = (doc?: DayDoc): Leg | undefined =>
  doc?.legs.find((l) => l.endKm === null);

// ------------------------------------------------------------- Lenkzeit-Regeln
// VO (EG) 561/2006 Art. 6–8. Hinweise für den Fahrer, keine Rechtsprüfung:
// Wochen-/Doppelwochenlenkzeit und Wochenruhe werden nicht berechnet.

export const LIMIT = {
  block: 4.5 * HOUR,
  daily: 9 * HOUR,
  dailyMax: 10 * HOUR,
  restMin: 9 * HOUR,
  rest: 11 * HOUR,
};

export interface DriveState {
  /** Lenkzeit seit der letzten ausreichenden Unterbrechung. */
  sinceBreak: number;
  /** Längste Lenkzeit ohne ausreichende Unterbrechung in dieser Schicht. */
  longestBlock: number;
  /** Nötige Pause: 45 min, oder 30 min nach einem ersten Teil von 15 min. */
  breakNeeded: number;
  /** Lenkzeit seit der letzten Ruhezeit von mindestens 9 h. */
  shiftDriving: number;
  /** Ruhezeit vor der aktuellen Schicht, null = unbekannt. */
  restBefore: number | null;
}

/** `events` darf über mehrere Tage gehen (Schicht über Mitternacht). */
export function driveState(events: DayEvent[], now: number): DriveState {
  const s: DriveState = {
    sinceBreak: 0,
    longestBlock: 0,
    breakNeeded: 45 * MIN,
    shiftDriving: 0,
    restBefore: null,
  };

  // Aufeinanderfolgende Abschnitte zusammenfassen (Tageswechsel, Doppeltipp).
  const merged: { type: EventType; start: number; end: number }[] = [];
  for (const seg of segments(events, now)) {
    const last = merged[merged.length - 1];
    const resting = (t?: EventType) => t === "pause" || t === "ende";
    if (last && (last.type === seg.type || (resting(last.type) && resting(seg.type))))
      last.end = seg.end;
    else merged.push({ type: seg.type, start: seg.start, end: seg.end });
  }

  merged.forEach((seg, i) => {
    const length = seg.end - seg.start;
    if (seg.type === "lenken") {
      s.sinceBreak += length;
      s.shiftDriving += length;
      s.longestBlock = Math.max(s.longestBlock, s.sinceBreak);
    } else if (seg.type === "pause" || seg.type === "ende") {
      if (length >= LIMIT.restMin) {
        s.shiftDriving = 0;
        s.longestBlock = 0;
      }
      // Die Ruhezeit steht erst fest, wenn danach wieder gearbeitet wird.
      if (i < merged.length - 1 && length >= 3 * HOUR) s.restBefore = length;
      if (length >= s.breakNeeded) {
        s.sinceBreak = 0;
        s.breakNeeded = 45 * MIN;
      } else if (length >= 15 * MIN) {
        s.breakNeeded = 30 * MIN;
      }
    }
  });
  return s;
}

export interface Hint {
  level: "warn" | "alert";
  text: string;
}

export function hints(s: DriveState): Hint[] {
  const out: Hint[] = [];
  const pause = s.breakNeeded / MIN;
  if (s.sinceBreak > LIMIT.block)
    out.push({ level: "alert", text: `Über 4:30 Std. gelenkt – jetzt ${pause} Minuten Pause machen.` });
  else if (s.sinceBreak >= LIMIT.block - 30 * MIN)
    out.push({
      level: "warn",
      text: `In ${formatDuration(LIMIT.block - s.sinceBreak)} Std. sind ${pause} Minuten Pause fällig.`,
    });
  if (s.shiftDriving > LIMIT.dailyMax)
    out.push({ level: "alert", text: "Über 10 Std. Tageslenkzeit – nicht weiterfahren." });
  else if (s.shiftDriving > LIMIT.daily)
    out.push({ level: "alert", text: "Über 9 Std. Tageslenkzeit – bis 10 Std. nur zweimal pro Woche erlaubt." });
  else if (s.shiftDriving >= LIMIT.daily - 30 * MIN)
    out.push({ level: "warn", text: "Die 9 Std. Tageslenkzeit sind fast erreicht." });
  if (s.restBefore !== null && s.restBefore < LIMIT.restMin)
    out.push({ level: "alert", text: `Nur ${formatDuration(s.restBefore)} Std. Ruhezeit vor dieser Schicht.` });
  else if (s.restBefore !== null && s.restBefore < LIMIT.rest)
    out.push({ level: "warn", text: `Verkürzte Ruhezeit: ${formatDuration(s.restBefore)} statt 11 Std.` });
  return out;
}

/** Hinweise fürs Büro zu einem Tag, inklusive Vorgeschichte. */
export function dayHints(doc: DayDoc, previous: DayDoc | undefined, now: number): Hint[] {
  if (!doc.events.length) return [];
  const last = doc.events[doc.events.length - 1];
  const until = last.type === "ende" ? Date.parse(last.t) : Math.min(now, dayEnd(doc.day));
  const s = driveState([...(previous?.events ?? []), ...doc.events], until);
  const out = hints({ ...s, sinceBreak: 0 });
  if (s.longestBlock > LIMIT.block)
    out.unshift({
      level: "alert",
      text: `${formatDuration(s.longestBlock)} Std. ohne ausreichende Pause gelenkt.`,
    });
  return out;
}

// ----------------------------------------------------------------- Prüfungen

export function emptyDay(day: string): DayDoc {
  return {
    day,
    kind: "work",
    events: [],
    legs: [],
    note: "",
    signature: null,
    status: "open",
    return_reason: null,
    submitted_at: null,
    rev: 0,
  };
}

/** Prüft geänderte Einträge; null = in Ordnung. */
export function checkEvents(day: string, events: DayEvent[], now: number): string | null {
  const from = dayStart(day);
  const to = Math.min(dayEnd(day), now);
  let last = -Infinity;
  for (const e of events) {
    const t = Date.parse(e.t);
    if (Number.isNaN(t)) return "Bitte eine Uhrzeit eintragen.";
    if (t > to) return "Eine Uhrzeit liegt in der Zukunft.";
    if (t < from) return "Eine Uhrzeit liegt vor diesem Tag.";
    if (t <= last) return "Zwei Einträge haben dieselbe Uhrzeit.";
    last = t;
  }
  if (events[0]?.type === "ende") return "Der Tag kann nicht mit Feierabend beginnen.";
  return null;
}

/** Was fehlt noch, bevor der Tag abgegeben werden kann? */
export function missing(doc: DayDoc): string[] {
  if (doc.kind === "free") return [];
  const out: string[] = [];
  if (doc.events.length < 2) out.push("Es sind noch keine Zeiten eingetragen.");
  else if (currentActivity(doc) !== "ende") out.push("Der Feierabend fehlt noch.");
  if (doc.events.some((e) => e.type === "lenken") && !doc.legs.length)
    out.push("Zur Lenkzeit fehlt die Fahrt mit Fahrzeug und Kilometerstand.");
  doc.legs.forEach((l, i) => {
    if (!l.plate || !l.startPlace || !l.endPlace || l.endKm === null || l.endKm < l.startKm)
      out.push(`Fahrt ${i + 1} ist unvollständig.`);
  });
  return out;
}

/** "123.456" -> 123456; null bei ungültiger Eingabe. */
export function parseKm(text: string): number | null {
  const clean = text.replace(/[.\s]/g, "");
  return /^\d{1,7}$/.test(clean) ? Number(clean) : null;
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
