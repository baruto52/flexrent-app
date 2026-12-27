"use client";

import { useState, type FormEvent } from "react";
import { parseKm, type DayDoc, type Leg } from "@/lib/fahrtenbuch/logic";
import { useFahrtenbuch } from "@/lib/fahrtenbuch/store";
import type { Arrival, NewLeg } from "@/lib/fahrtenbuch/actions";
import { Button, Field, Notice, fieldClass } from "./ui";

/** Zuletzt benutzte Orte als Vorschläge. */
function usePlaces(): string[] {
  const { days } = useFahrtenbuch();
  const all = Object.values(days)
    .sort((a, b) => b.doc.day.localeCompare(a.doc.day))
    .flatMap((e) => e.doc.legs.flatMap((l) => [l.endPlace, l.startPlace]));
  return [...new Set(all.filter(Boolean))].slice(0, 30);
}

function PlaceField(props: { label: string; value: string; onChange: (v: string) => void }) {
  const places = usePlaces();
  return (
    <>
      <Field
        label={props.label}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        list="fb-orte"
        maxLength={120}
        autoComplete="off"
        placeholder="z. B. Köln, Lager"
      />
      <datalist id="fb-orte">
        {places.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
    </>
  );
}

const lastLeg = (days: Record<string, { doc: DayDoc }>): Leg | undefined =>
  Object.values(days)
    .sort((a, b) => b.doc.day.localeCompare(a.doc.day))
    .flatMap((e) => [...e.doc.legs].reverse())[0];

/** Fahrzeug, Ort und km-Stand bei Fahrtbeginn. */
export function StartLegForm({
  submit, onSubmit, onCancel,
}: { submit: string; onSubmit: (leg: NewLeg) => void; onCancel?: () => void }) {
  const { profile, days } = useFahrtenbuch();
  const vehicles = profile!.vehicles.filter((v) => v.active);
  const previous = lastLeg(days);
  const suggestKm = (id: string) =>
    (previous?.vehicleId === id && previous.endKm !== null
      ? Math.max(previous.endKm, vehicles.find((v) => v.id === id)?.last_km ?? 0)
      : vehicles.find((v) => v.id === id)?.last_km) ?? null;

  const firstId =
    vehicles.find((v) => v.id === previous?.vehicleId)?.id ?? (vehicles.length === 1 ? vehicles[0].id : "");
  const [vehicleId, setVehicleId] = useState(firstId);
  const [plate, setPlate] = useState("");
  const [km, setKm] = useState(() => String(suggestKm(firstId) ?? ""));
  const [place, setPlace] = useState(previous?.endPlace ?? "");
  const [purpose, setPurpose] = useState("");
  const [error, setError] = useState("");

  const other = vehicleId === "other" || !vehicles.length;
  const known = other ? null : suggestKm(vehicleId);
  const kmValue = parseKm(km);

  function save(e: FormEvent) {
    e.preventDefault();
    const finalPlate = other ? plate.trim().toUpperCase() : vehicles.find((v) => v.id === vehicleId)?.plate;
    if (!finalPlate) return setError("Bitte das Fahrzeug angeben.");
    if (kmValue === null) return setError("Bitte den Kilometerstand als ganze Zahl eintragen.");
    if (!place.trim()) return setError("Bitte den Ort eintragen.");
    onSubmit({
      vehicleId: other ? null : vehicleId,
      plate: finalPlate,
      startKm: kmValue,
      startPlace: place.trim(),
      purpose: purpose.trim(),
    });
  }

  return (
    <form onSubmit={save} className="space-y-4">
      {!!vehicles.length && (
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">Fahrzeug</span>
          <select
            className={fieldClass}
            value={vehicleId}
            onChange={(e) => {
              setVehicleId(e.target.value);
              setKm(String(suggestKm(e.target.value) ?? ""));
            }}
          >
            <option value="">Bitte wählen</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate}
                {v.label && ` – ${v.label}`}
              </option>
            ))}
            <option value="other">Anderes Fahrzeug</option>
          </select>
        </label>
      )}
      {other && (
        <Field label="Kennzeichen" value={plate} onChange={(e) => setPlate(e.target.value)} maxLength={15} placeholder="K-AB 1234" autoCapitalize="characters" />
      )}
      <Field
        label="Kilometerstand jetzt"
        value={km}
        onChange={(e) => setKm(e.target.value)}
        inputMode="numeric"
        hint={known !== null ? `Zuletzt eingetragen: ${known.toLocaleString("de-DE")} km. Bitte mit dem Tacho vergleichen.` : undefined}
      />
      {known !== null && kmValue !== null && kmValue < known && (
        <Notice level="warn">Der Stand ist niedriger als beim letzten Mal.</Notice>
      )}
      <PlaceField label="Ort jetzt" value={place} onChange={setPlace} />
      <Field label="Ziel, Kunde oder Zweck (freiwillig)" value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={200} />
      {error && <Notice level="alert">{error}</Notice>}
      <Button type="submit">{submit}</Button>
      {onCancel && (
        <Button variant="light" onClick={onCancel}>
          Abbrechen
        </Button>
      )}
    </form>
  );
}

/** Ort und km-Stand bei Fahrtende; `withTime` fragt zusätzlich die Uhrzeit ab. */
export function ArrivalForm({
  leg, submit, withTime, onSubmit, onCancel,
}: {
  leg?: Leg;
  submit: string;
  withTime?: boolean;
  /** Gibt eine Fehlermeldung zurück, wenn die Eingabe nicht passt. */
  onSubmit: (arrival: Arrival | null, time: string) => string | null | void;
  onCancel?: () => void;
}) {
  const [km, setKm] = useState("");
  const [place, setPlace] = useState("");
  const [time, setTime] = useState("");
  const [error, setError] = useState("");
  const value = parseKm(km);
  const driven = leg && value !== null ? value - leg.startKm : null;

  function save(e: FormEvent) {
    e.preventDefault();
    if (withTime && !time) return setError("Bitte die Uhrzeit eintragen.");
    if (leg) {
      if (value === null) return setError("Bitte den Kilometerstand als ganze Zahl eintragen.");
      if (driven! < 0) return setError(`Der Stand muss mindestens ${leg.startKm.toLocaleString("de-DE")} sein.`);
      if (!place.trim()) return setError("Bitte den Ort eintragen.");
    }
    setError(onSubmit(leg ? { km: value!, place: place.trim() } : null, time) || "");
  }

  return (
    <form onSubmit={save} className="space-y-4">
      {withTime && <Field label="Uhrzeit Feierabend" type="time" value={time} onChange={(e) => setTime(e.target.value)} />}
      {leg && (
        <>
          <Field
            label={`Kilometerstand ${leg.plate}`}
            value={km}
            onChange={(e) => setKm(e.target.value)}
            inputMode="numeric"
            hint={`Beginn: ${leg.startKm.toLocaleString("de-DE")} km${driven !== null && driven >= 0 ? ` · gefahren: ${driven.toLocaleString("de-DE")} km` : ""}`}
          />
          {driven !== null && driven > 1200 && (
            <Notice level="warn">Das sind über 1.200 km. Stimmt der Kilometerstand?</Notice>
          )}
          <PlaceField label="Ort" value={place} onChange={setPlace} />
        </>
      )}
      {error && <Notice level="alert">{error}</Notice>}
      <Button type="submit">{submit}</Button>
      {onCancel && (
        <Button variant="light" onClick={onCancel}>
          Abbrechen
        </Button>
      )}
    </form>
  );
}
