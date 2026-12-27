import {
  berlinToMs, addDays, currentActivity, dayEnd, openLeg,
  type Activity, type DayDoc, type EventType, type Leg,
} from "./logic";
import { updateDay } from "./store";

const minute = (ms: number) => new Date(Math.floor(ms / 60_000) * 60_000).toISOString();

export type NewLeg = Pick<Leg, "vehicleId" | "plate" | "startPlace" | "startKm" | "purpose">;

export const makeLeg = (l: NewLeg): Leg => ({
  ...l,
  id: crypto.randomUUID(),
  endPlace: "",
  endKm: null,
});

/** Hängt eine Tätigkeit an; ein zweiter Tipp in derselben Minute korrigiert den ersten. */
export function withEvent(doc: DayDoc, type: EventType, ms: number): DayDoc {
  const t = minute(ms);
  const events = [...doc.events];
  if (events.length && events[events.length - 1].t >= t) events.pop();
  const last = events[events.length - 1];
  if (last?.type === type || (!last && type === "ende")) return { ...doc, events };
  return { ...doc, kind: "work", events: [...events, { t, type }] };
}

export const withLegClosed = (doc: DayDoc, endPlace: string, endKm: number): DayDoc => ({
  ...doc,
  legs: doc.legs.map((l) => (l.endKm === null ? { ...l, endPlace, endKm } : l)),
});

export const withLeg = (doc: DayDoc, leg: NewLeg): DayDoc => ({
  ...doc,
  legs: [...doc.legs, makeLeg(leg)],
});

export interface Arrival {
  place: string;
  km: number;
}

/** Schicht läuft über Mitternacht: altes Blatt um 24 Uhr schließen, neues öffnen. */
export function rollOver(doc: DayDoc, arrival: Arrival | null) {
  const midnight = new Date(dayEnd(doc.day)).toISOString();
  const activity = currentActivity(doc) as Activity;
  const leg = openLeg(doc);
  updateDay(doc.day, (d) => {
    const closed = arrival ? withLegClosed(d, arrival.place, arrival.km) : d;
    return { ...closed, events: [...d.events, { t: midnight, type: "ende" }] };
  });
  updateDay(addDays(doc.day, 1), (d) => ({
    ...d,
    kind: "work",
    events: [{ t: midnight, type: activity }, ...d.events],
    legs:
      leg && arrival
        ? [makeLeg({ ...leg, startPlace: arrival.place, startKm: arrival.km }), ...d.legs]
        : d.legs,
  }));
}

/** Vergessenen Feierabend nachtragen. */
export function endLate(doc: DayDoc, time: string, arrival: Arrival | null) {
  updateDay(doc.day, (d) => {
    const closed = arrival ? withLegClosed(d, arrival.place, arrival.km) : d;
    const t = new Date(berlinToMs(doc.day, time)).toISOString();
    return { ...closed, events: [...d.events, { t, type: "ende", manual: true }] };
  });
}
