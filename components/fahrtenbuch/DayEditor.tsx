"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  ACTIVITY_LABEL, berlinTime, berlinToMs, checkEvents, dayEnd, parseKm,
  type DayDoc, type EventType,
} from "@/lib/fahrtenbuch/logic";
import { updateDay, useFahrtenbuch } from "@/lib/fahrtenbuch/store";
import { makeLeg } from "@/lib/fahrtenbuch/actions";
import { Button, Card, Field, Notice, fieldClass } from "./ui";

interface Row {
  key: string;
  /** Unveränderte Zeiten behalten ihren genauen Zeitpunkt. */
  original?: { t: string; time: string; type: EventType; manual?: boolean };
  time: string;
  type: EventType;
}

/** Zeiten und Fahrten eines Tages von Hand eintragen oder korrigieren. */
export default function DayEditor({ doc, onDone }: { doc: DayDoc; onDone: () => void }) {
  const { profile } = useFahrtenbuch();
  const [rows, setRows] = useState<Row[]>(() =>
    doc.events.map((e) => {
      const ms = Date.parse(e.t);
      // Mitternacht am Ende des Tages lässt sich nur als 24:00 darstellen.
      const time = ms === dayEnd(doc.day) ? "24:00" : berlinTime(ms);
      return { key: e.t, time, type: e.type, original: { ...e, time } };
    })
  );
  const [legs, setLegs] = useState(() =>
    doc.legs.map((l) => ({ ...l, startText: String(l.startKm), endText: l.endKm === null ? "" : String(l.endKm) }))
  );
  const [error, setError] = useState("");

  const patchRow = (key: string, p: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...p } : x)));
  const patchLeg = (id: string, p: Partial<(typeof legs)[number]>) =>
    setLegs((r) => r.map((x) => (x.id === id ? { ...x, ...p } : x)));

  function save() {
    if (rows.some((r) => !r.time)) return setError("Bitte bei jedem Eintrag eine Uhrzeit angeben.");
    const events = rows
      .map((r) => {
        const o = r.original;
        if (o && o.time === r.time)
          return { t: o.t, type: r.type, ...(o.manual || o.type !== r.type ? { manual: true } : {}) };
        return { t: new Date(berlinToMs(doc.day, r.time)).toISOString(), type: r.type, manual: true };
      })
      .sort((a, b) => a.t.localeCompare(b.t));
    const problem = checkEvents(doc.day, events, Date.now());
    if (problem) return setError(problem);

    const nextLegs = [];
    let openCount = 0;
    for (const [i, { startText, endText, ...l }] of legs.entries()) {
      const startKm = parseKm(startText);
      const endKm = endText.trim() ? parseKm(endText) : null;
      const plate = l.plate.trim().toUpperCase();
      if (!plate || startKm === null || !l.startPlace.trim())
        return setError(`Fahrt ${i + 1}: Bitte Kennzeichen, Startort und Kilometerstand eintragen.`);
      if (endText.trim() && (endKm === null || endKm < startKm))
        return setError(`Fahrt ${i + 1}: Der Kilometerstand am Ende passt nicht.`);
      if (endKm !== null && !l.endPlace.trim()) return setError(`Fahrt ${i + 1}: Der Zielort fehlt.`);
      if (endKm === null) openCount++;
      nextLegs.push({
        ...l,
        plate,
        vehicleId: profile!.vehicles.find((v) => v.plate === plate)?.id ?? null,
        startKm,
        endKm,
        startPlace: l.startPlace.trim(),
        endPlace: endKm === null ? "" : l.endPlace.trim(),
      });
    }
    if (openCount > 1) return setError("Es kann nur eine Fahrt offen sein. Bitte die anderen abschließen.");

    updateDay(doc.day, (d) => ({ ...d, kind: "work", events, legs: nextLegs }));
    onDone();
  }

  return (
    <div className="space-y-4">
      <Card title="Zeiten">
        <p className="mb-3 text-slate-600">Jede Tätigkeit gilt, bis die nächste beginnt. Zum Schluss kommt „Feierabend“.</p>
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-2">
              {r.time === "24:00" ? (
                <span className="w-32 shrink-0 px-3 font-semibold">24:00</span>
              ) : (
                <input
                  type="time"
                  aria-label="Uhrzeit"
                  value={r.time}
                  onChange={(e) => patchRow(r.key, { time: e.target.value })}
                  className={`${fieldClass} !w-32 shrink-0`}
                />
              )}
              <select aria-label="Tätigkeit" value={r.type} onChange={(e) => patchRow(r.key, { type: e.target.value as EventType })} className={`${fieldClass} min-w-0`}>
                {Object.entries(ACTIVITY_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <button type="button" aria-label="Eintrag löschen" onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))} className="grid size-11 shrink-0 place-items-center text-red-700">
                <Trash2 size={20} />
              </button>
            </li>
          ))}
        </ul>
        <Button small variant="light" className="mt-3" onClick={() => setRows((r) => [...r, { key: crypto.randomUUID(), time: "", type: r.length ? "ende" : "arbeit" }])}>
          <Plus size={18} aria-hidden /> Zeit hinzufügen
        </Button>
      </Card>

      <Card title="Fahrten">
        <ul className="space-y-6">
          {legs.map((l, i) => (
            <li key={l.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold">Fahrt {i + 1}</h3>
                <button type="button" onClick={() => setLegs((x) => x.filter((y) => y.id !== l.id))} className="min-h-11 text-sm font-semibold text-red-700 underline">
                  Fahrt löschen
                </button>
              </div>
              <Field label="Kennzeichen" value={l.plate} onChange={(e) => patchLeg(l.id, { plate: e.target.value })} list="fb-kennzeichen" maxLength={15} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Startort" value={l.startPlace} onChange={(e) => patchLeg(l.id, { startPlace: e.target.value })} maxLength={120} />
                <Field label="km Beginn" value={l.startText} onChange={(e) => patchLeg(l.id, { startText: e.target.value })} inputMode="numeric" />
                <Field label="Zielort" value={l.endPlace} onChange={(e) => patchLeg(l.id, { endPlace: e.target.value })} maxLength={120} />
                <Field label="km Ende" value={l.endText} onChange={(e) => patchLeg(l.id, { endText: e.target.value })} inputMode="numeric" />
              </div>
              <Field label="Kunde oder Zweck (freiwillig)" value={l.purpose} onChange={(e) => patchLeg(l.id, { purpose: e.target.value })} maxLength={200} />
            </li>
          ))}
        </ul>
        <datalist id="fb-kennzeichen">
          {profile!.vehicles.filter((v) => v.active).map((v) => (
            <option key={v.id} value={v.plate} />
          ))}
        </datalist>
        <Button
          small
          variant="light"
          className="mt-3"
          onClick={() =>
            setLegs((x) => {
              const prev = x[x.length - 1];
              const leg = makeLeg({ vehicleId: null, plate: prev?.plate ?? "", startPlace: prev?.endPlace ?? "", startKm: 0, purpose: "" });
              return [...x, { ...leg, startText: prev?.endText ?? "", endText: "" }];
            })
          }
        >
          <Plus size={18} aria-hidden /> Fahrt hinzufügen
        </Button>
      </Card>

      {error && <Notice level="alert">{error}</Notice>}
      <Button onClick={save}>Speichern</Button>
      <Button variant="light" onClick={onDone}>
        Abbrechen
      </Button>
    </div>
  );
}
