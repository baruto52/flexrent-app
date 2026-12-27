import assert from "node:assert/strict";
import { test } from "node:test";
import * as L from "../lib/logic.ts";

let n = 0;
const at = (day, time) => new Date(L.berlinToMs(day, time)).toISOString();
const shift = (day, from, to, extra = {}) => {
  const t = to ? L.manualTimes(day, from, to) : { start: L.berlinToMs(day, from) };
  return {
    id: String(++n), started_at: new Date(t.start).toISOString(), ended_at: to ? new Date(t.end).toISOString() : null,
    break_min: 0, status: "confirmed", ...extra,
  };
};

test("Arbeitszeit zieht die Pause ab", () => {
  assert.equal(L.formatDuration(L.netTime(shift("2027-01-11", "07:00", "16:15", { break_min: 45 }))), "8:30");
  assert.equal(L.decimalHours(8.25 * L.HOUR), "8,25");
});

test("Nachtschicht endet am Folgetag und zählt zum Starttag", () => {
  const s = shift("2027-01-31", "22:00", "06:00");
  assert.equal(L.netTime(s), 8 * L.HOUR);
  assert.equal(L.shiftDay(s), "2027-01-31");
  assert.equal(L.shiftTimes(s), "22:00 – 06:00 (Folgetag)");
});

test("Zeitumstellung zählt die echten Stunden", () => {
  assert.equal(L.netTime(shift("2027-03-27", "22:00", "06:00")), 7 * L.HOUR);
  assert.equal(L.netTime(shift("2027-10-30", "22:00", "06:00")), 9 * L.HOUR);
});

test("Nur bestätigte Schichten zählen", () => {
  const list = [shift("2027-01-11", "07:00", "10:00"), ...["open", "returned", "void"].map((status) => shift("2027-01-12", "07:00", "10:00", { status }))];
  assert.equal(L.confirmedTime(list), 3 * L.HOUR);
  assert.equal(L.unconfirmed(list), 2);
});

test("Pausenpflicht richtet sich nach der Arbeitszeit ohne Pause", () => {
  assert.equal(L.neededBreak(6 * L.HOUR, 0), 0);
  assert.equal(L.neededBreak(6 * L.HOUR + L.MIN, 0), 30);
  assert.equal(L.neededBreak(9.5 * L.HOUR, 30), 30);
  assert.equal(L.neededBreak(9.5 * L.HOUR + L.MIN, 30), 45);
});

test("Hinweise: 10 Stunden über geteilte Schichten, Ruhezeit nur über Tage", () => {
  const a = shift("2027-01-11", "05:00", "11:00");
  const b = shift("2027-01-11", "14:00", "19:00");
  const c = shift("2027-01-12", "05:00", "09:00");
  const own = [a, b, c];
  assert.deepEqual(L.shiftHints(b, own), ["Über 10 Std. Arbeitszeit am Tag (11:00)"]);
  assert.deepEqual(L.shiftHints(c, own), ["Nur 10:00 Std. Ruhezeit davor (11 Std. sind Pflicht)"]);
  assert.deepEqual(L.shiftHints(shift("2027-01-20", "07:00", "12:00"), []), []);
});

test("Prüfung erkennt Zukunft und Überschneidung", () => {
  const now = Date.parse(at("2027-01-11", "18:00"));
  const own = [shift("2027-01-11", "07:00", "12:00")];
  const check = (from, to, list = own) => L.checkTimes("x", L.berlinToMs("2027-01-11", from), to && L.berlinToMs("2027-01-11", to), list, now);
  assert.equal(check("12:00", "17:00"), null);
  assert.match(check("11:59", "17:00"), /Überschneidet/);
  assert.match(check("13:00", "19:00"), /Zukunft/);
  assert.match(check("06:00", null), /Überschneidet/);
  assert.equal(check("08:00", "09:00", [{ ...own[0], status: "void" }]), null);
});

test("Monatsgrenzen", () => {
  assert.equal(L.nextMonth("2026-12"), "2027-01-01");
  assert.equal(L.nextMonth("2027-01"), "2027-02-01");
});

test("CSV entschärft Formeln", () => {
  assert.equal(L.toCsv([["=1+1", 'a"b', -3]]), '\uFEFF"\'=1+1";"a""b";"-3"');
});
