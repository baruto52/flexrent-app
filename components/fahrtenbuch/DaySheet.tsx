"use client";

import {
  ACTIVITY_LABEL, berlinTime, dayEnd, dayStart, formatDay, formatDuration, fullDay, kmTotal, totals,
  type DayDoc, type EventType,
} from "@/lib/fahrtenbuch/logic";
import { ACTIVITY_COLOR } from "./ui";

const ORDER: EventType[] = ["lenken", "arbeit", "bereitschaft", "pause", "ende"];
const label = (t: EventType) => (t === "ende" ? "Ruhezeit" : ACTIVITY_LABEL[t]);
const km = (n: number) => n.toLocaleString("de-DE");

/** Das Tagesblatt – identisch am Bildschirm, im Büro und im Ausdruck. */
export default function DaySheet({
  doc, driver, company, now,
}: { doc: DayDoc; driver: string; company: string; now: number }) {
  const from = dayStart(doc.day);
  const length = dayEnd(doc.day) - from;
  const list = fullDay(doc, now);
  const sum = totals(list);
  const manual = doc.events.some((e) => e.manual);
  const pct = (ms: number) => `${(ms / length) * 100}%`;

  return (
    <article className="fb-sheet space-y-4 text-slate-900">
      <header className="border-b border-slate-300 pb-3">
        <h2 className="text-xl font-bold">Tageskontrollblatt</h2>
        <p className="font-semibold">{formatDay(doc.day, true)}</p>
        <p>
          {driver} · {company}
        </p>
      </header>

      {doc.kind === "free" ? (
        <p className="text-lg font-semibold">Kein Fahrdienst an diesem Tag</p>
      ) : (
        <>
          <div>
            <div className="fb-colors relative h-8 w-full overflow-hidden rounded bg-slate-100">
              {list.map((s) => (
                <span
                  key={`${s.start}-${s.index}`}
                  title={`${label(s.type)} ${berlinTime(s.start)}–${berlinTime(s.end)}`}
                  className="absolute inset-y-0"
                  style={{ left: pct(s.start - from), width: pct(s.end - s.start), background: ACTIVITY_COLOR[s.type] }}
                />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-xs tabular-nums text-slate-600">
              {["0", "6", "12", "18", "24"].map((h) => (
                <span key={h}>{h} Uhr</span>
              ))}
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
            {ORDER.map((t) => (
              <div key={t} className="flex items-center gap-2">
                <span className="fb-colors size-3 shrink-0 rounded-sm" style={{ background: ACTIVITY_COLOR[t] }} />
                <dt className="grow text-sm">{label(t)}</dt>
                <dd className="font-bold tabular-nums">{formatDuration(sum[t])}</dd>
              </div>
            ))}
            <div className="flex items-center gap-2">
              <span className="size-3 shrink-0" />
              <dt className="grow text-sm">Kilometer</dt>
              <dd className="font-bold tabular-nums">{km(kmTotal(doc.legs))}</dd>
            </div>
          </dl>

          <div>
            <h3 className="mb-1 font-bold">Fahrten</h3>
            {!doc.legs.length && <p className="text-slate-600">Keine Fahrt eingetragen.</p>}
            <ul className="divide-y divide-slate-200">
              {doc.legs.map((l) => (
                <li key={l.id} className="py-2">
                  <div className="flex justify-between gap-3 font-semibold">
                    <span>{l.plate}</span>
                    <span className="tabular-nums">{l.endKm === null ? "unterwegs" : `${km(l.endKm - l.startKm)} km`}</span>
                  </div>
                  <div className="break-words">
                    {l.startPlace} ({km(l.startKm)}) → {l.endPlace || "…"}
                    {l.endKm !== null && ` (${km(l.endKm)})`}
                  </div>
                  {l.purpose && <div className="break-words text-sm text-slate-600">{l.purpose}</div>}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-1 font-bold">Zeiten</h3>
            <table className="w-full text-left tabular-nums">
              <thead className="text-sm text-slate-600">
                <tr>
                  <th className="font-semibold">Von</th>
                  <th className="font-semibold">Bis</th>
                  <th className="font-semibold">Tätigkeit</th>
                  <th className="text-right font-semibold">Dauer</th>
                </tr>
              </thead>
              <tbody>
                {list
                  .filter((s) => s.end > s.start || s.index !== null)
                  .map((s) => (
                    <tr key={`${s.start}-${s.index}`} className="border-t border-slate-200">
                      <td className="py-1">
                        {berlinTime(s.start)}
                        {s.index !== null && doc.events[s.index].manual && "*"}
                      </td>
                      <td>{s.end === dayEnd(doc.day) ? "24:00" : berlinTime(s.end)}</td>
                      <td>{label(s.type)}</td>
                      <td className="text-right">{formatDuration(s.end - s.start)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {manual && <p className="mt-1 text-sm text-slate-600">* Uhrzeit von Hand eingetragen</p>}
          </div>
        </>
      )}

      {doc.note && (
        <div>
          <h3 className="font-bold">Bemerkung</h3>
          <p className="whitespace-pre-wrap break-words">{doc.note}</p>
        </div>
      )}

      <footer className="border-t border-slate-300 pt-3">
        {doc.signature ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={doc.signature} alt={`Unterschrift ${driver}`} className="h-16" />
        ) : (
          <p className="text-slate-600">Noch nicht unterschrieben</p>
        )}
        {doc.submitted_at && doc.status === "submitted" && (
          <p className="text-sm text-slate-600">
            Digital unterschrieben und abgegeben am{" "}
            {new Date(doc.submitted_at).toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" })} · Fassung {doc.rev}
          </p>
        )}
      </footer>
    </article>
  );
}
