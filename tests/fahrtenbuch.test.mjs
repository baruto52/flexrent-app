import test from "node:test";
import assert from "node:assert/strict";
import {
  HOUR, addDays, berlinDay, berlinTime, berlinToMs, checkEvents, dayEnd, dayHints, dayStart,
  driveState, emptyDay, fullDay, hints, missing, parseKm, toCsv, totals,
} from "../lib/fahrtenbuch/logic.ts";

const D = "2026-12-28";
const at = (time, type, day = D) => ({ t: new Date(berlinToMs(day, time)).toISOString(), type });
const state = (events, time, day = D) => driveState(events, berlinToMs(day, time));

test("Ortszeit und Sommerzeit", () => {
  assert.equal(new Date(berlinToMs("2026-07-01", "08:00")).toISOString(), "2026-07-01T06:00:00.000Z");
  assert.equal(new Date(berlinToMs("2026-12-01", "08:00")).toISOString(), "2026-12-01T07:00:00.000Z");
  assert.equal(berlinTime(berlinToMs("2026-03-29", "03:30")), "03:30");
  assert.equal(dayEnd("2026-03-29") - dayStart("2026-03-29"), 23 * HOUR);
  assert.equal(dayEnd("2026-10-25") - dayStart("2026-10-25"), 25 * HOUR);
  assert.equal(berlinDay(Date.parse("2026-12-27T23:30:00Z")), "2026-12-28");
  assert.equal(addDays("2026-02-28", 1), "2026-03-01");
});

test("45 Minuten Pause setzt die Lenkzeit zurück, 44 nicht", () => {
  const ev = (end) => [at("06:00", "lenken"), at("10:00", "pause"), at(end, "lenken")];
  assert.equal(state(ev("10:45"), "11:45").sinceBreak, 1 * HOUR);
  assert.equal(state(ev("10:44"), "11:44").sinceBreak, 5 * HOUR);
});

test("geteilte Pause: 15 + 30 zählt, 30 + 15 nicht", () => {
  const ev = (a, b) => [
    at("06:00", "lenken"), at("08:00", "pause"), at(a, "lenken"),
    at("10:00", "pause"), at(b, "lenken"),
  ];
  assert.equal(state(ev("08:15", "10:30"), "11:30").sinceBreak, 1 * HOUR);
  assert.equal(state(ev("08:30", "10:15"), "11:15").sinceBreak, 4.5 * HOUR);
});

test("andere Arbeit ist keine Pause", () => {
  const s = state([at("06:00", "lenken"), at("09:00", "arbeit"), at("10:00", "lenken")], "12:00");
  assert.equal(s.sinceBreak, 5 * HOUR);
  assert.equal(hints(s)[0].level, "alert");
});

test("Schicht über Mitternacht läuft weiter, Ruhezeit wird erkannt", () => {
  const next = addDays(D, 1);
  const night = [at("22:00", "lenken"), at("00:00", "lenken", next)];
  assert.equal(state(night, "02:00", next).sinceBreak, 4 * HOUR);
  const short = [at("08:00", "lenken"), at("20:00", "ende"), at("04:00", "lenken", next)];
  const s = state(short, "05:00", next);
  assert.equal(s.restBefore, 8 * HOUR);
  assert.equal(s.sinceBreak, 1 * HOUR);
  assert.equal(s.shiftDriving, 13 * HOUR);
});

test("Büro-Hinweis bleibt auch nach späterer Pause sichtbar", () => {
  const doc = { ...emptyDay(D), events: [
    at("06:00", "lenken"), at("11:00", "pause"), at("12:00", "lenken"), at("13:00", "ende"),
  ] };
  const h = dayHints(doc, undefined, dayEnd(D));
  assert.equal(h.length, 1);
  assert.match(h[0].text, /^5:00/);
});

test("voller Tag ergibt 24 Stunden", () => {
  const doc = { ...emptyDay(D), events: [at("06:00", "arbeit"), at("07:00", "lenken"), at("15:00", "ende")] };
  const sum = totals(fullDay(doc, dayEnd(D) + HOUR));
  assert.equal(sum.lenken, 8 * HOUR);
  assert.equal(sum.arbeit, 1 * HOUR);
  assert.equal(sum.ende, 15 * HOUR);
});

test("Prüfungen vor dem Abgeben", () => {
  const now = berlinToMs(D, "18:00");
  assert.equal(checkEvents(D, [at("06:00", "arbeit"), at("07:00", "ende")], now), null);
  assert.match(checkEvents(D, [at("19:00", "arbeit")], now), /Zukunft/);
  assert.match(checkEvents(D, [at("06:00", "arbeit"), at("06:00", "ende")], now), /dieselbe/);
  const doc = { ...emptyDay(D), events: [at("06:00", "lenken"), at("07:00", "ende")] };
  assert.equal(missing(doc).length, 1);
  doc.legs = [{ id: "1", vehicleId: null, plate: "B-X 1", startPlace: "A", startKm: 10, endPlace: "B", endKm: 9, purpose: "" }];
  assert.match(missing(doc)[0], /unvollständig/);
  assert.deepEqual(missing({ ...emptyDay(D), kind: "free" }), []);
});

test("Kilometer und CSV", () => {
  assert.equal(parseKm("123.456"), 123456);
  assert.equal(parseKm("12a"), null);
  assert.equal(parseKm(""), null);
  assert.equal(toCsv([['=1+1', 'a"b', 5]]), '\uFEFF"\'=1+1";"a""b";"5"');
});
