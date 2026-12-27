"use client";

import { useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { berlinDay, currentActivity, emptyDay, missing } from "@/lib/fahrtenbuch/logic";
import { resolveConflict, updateDay, useFahrtenbuch } from "@/lib/fahrtenbuch/store";
import DayEditor from "./DayEditor";
import DaySheet from "./DaySheet";
import PrintButton from "./PrintButton";
import Signature from "./Signature";
import { Button, Card, Notice, fieldClass, useNow } from "./ui";

/** Ein Tag des Fahrers: ansehen, korrigieren, unterschreiben, abgeben. */
export default function DayView({ day, children }: { day: string; children?: ReactNode }) {
  const { profile, days } = useFahrtenbuch();
  const now = useNow();
  const [editing, setEditing] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);

  const entry = days[day];
  const doc = entry?.doc ?? emptyDay(day);
  const locked = doc.status === "submitted";
  const recorded = !!doc.events.length || doc.kind === "free" || !!doc.legs.length;
  const gaps = missing(doc);
  const driver = profile!.member.full_name;
  const company = profile!.company.name;

  if (entry?.conflict) {
    const done = entry.conflict.status === "submitted";
    return (
      <Card title="Zwei verschiedene Fassungen">
        <p className="mb-4">
          Dieser Tag wurde auch auf einem anderen Gerät geändert.
          {done ? " Dort wurde er bereits abgegeben, deshalb gilt diese Fassung." : " Welche Fassung stimmt?"}
        </p>
        <h3 className="mb-2 font-bold">Vom anderen Gerät</h3>
        <DaySheet doc={entry.conflict} driver={driver} company={company} now={now} />
        <Button className="my-4" onClick={() => resolveConflict(day, "server")}>
          Diese Fassung übernehmen
        </Button>
        {!done && (
          <>
            <h3 className="mb-2 font-bold">Von diesem Gerät</h3>
            <DaySheet doc={doc} driver={driver} company={company} now={now} />
            <Button variant="light" className="mt-4" onClick={() => resolveConflict(day, "device")}>
              Diese Fassung behalten
            </Button>
          </>
        )}
      </Card>
    );
  }

  if (editing) return <DayEditor doc={doc} onDone={() => setEditing(false)} />;

  return (
    <div className="space-y-4">
      {doc.status === "returned" && (
        <Notice level="alert">Vom Büro zurückgegeben: {doc.return_reason}</Notice>
      )}
      {entry?.error && <Notice level="alert">Nicht angenommen: {entry.error}</Notice>}
      {locked && !entry?.dirty && <Notice level="ok">Abgegeben. Das Büro hat dein Blatt.</Notice>}
      {locked && entry?.dirty && (
        <Notice level="warn">Unterschrieben. Wird ans Büro gesendet, sobald Netz da ist.</Notice>
      )}

      {recorded ? (
        <Card>
          <DaySheet doc={doc} driver={driver} company={company} now={now} />
          <div className="mt-4 flex flex-wrap gap-2">
            <PrintButton label="Drucken / PDF" company={company} load={() => [{ doc, driver }]} />
            {!locked && (
              <Button small variant="light" onClick={() => setEditing(true)}>
                <Pencil size={18} aria-hidden /> Korrigieren
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <Card title="Für diesen Tag gibt es noch keinen Eintrag">
          <div className="space-y-3">
            <Button onClick={() => setEditing(true)}>Tag von Hand nachtragen</Button>
            <Button variant="light" onClick={() => updateDay(day, (d) => ({ ...d, kind: "free" }))}>
              Kein Fahrdienst
            </Button>
          </div>
        </Card>
      )}

      {!locked && recorded && (
        <Card title="Unterschreiben und abgeben">
          {gaps.length ? (
            <Notice level="warn">
              <ul>
                {gaps.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            </Notice>
          ) : (
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-slate-700">Bemerkung (freiwillig)</span>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={doc.note}
                  onChange={(e) => updateDay(day, (d) => ({ ...d, note: e.target.value }))}
                  className={`${fieldClass} py-2`}
                />
              </label>
              <Signature onChange={setSignature} />
              <p className="text-slate-600">Danach kannst du den Tag nicht mehr ändern, außer das Büro gibt ihn zurück.</p>
              <Button
                disabled={!signature}
                onClick={() => updateDay(day, (d) => ({ ...d, signature, status: "submitted" }))}
              >
                Verbindlich abgeben
              </Button>
            </div>
          )}
          {doc.kind === "free" && (
            <Button variant="light" className="mt-3" onClick={() => updateDay(day, (d) => ({ ...d, kind: "work" }))}>
              Doch gearbeitet
            </Button>
          )}
          {day === berlinDay(now) && currentActivity(doc) === "ende" && (
            <p className="mt-3 text-slate-600">Geht es heute noch weiter? Dann gib erst nach der letzten Fahrt ab.</p>
          )}
        </Card>
      )}
      {/* Nicht während einer Korrektur anzeigen: Speichern würde neue Einträge überschreiben. */}
      {children}
    </div>
  );
}
