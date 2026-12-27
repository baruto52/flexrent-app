"use client";

import { useEffect, useState } from "react";
import { Building2, CalendarDays, CloudOff, LogOut, Settings, Truck, type LucideIcon } from "lucide-react";
import { hasUnsent, signOut, start, useFahrtenbuch } from "@/lib/fahrtenbuch/store";
import { Login, Onboarding } from "./Access";
import History from "./History";
import Manage from "./Manage";
import Office from "./Office";
import Today from "./Today";
import { Button, Card, Notice } from "./ui";

type Tab = "today" | "history" | "office" | "manage";

const TABS: { id: Tab; label: string; icon: LucideIcon; office?: boolean }[] = [
  { id: "today", label: "Heute", icon: Truck },
  { id: "history", label: "Verlauf", icon: CalendarDays },
  { id: "office", label: "Büro", icon: Building2, office: true },
  { id: "manage", label: "Verwaltung", icon: Settings, office: true },
];

// Eigene Druckregeln: nur die Blätter, eines pro Seite, mit Farben.
const PRINT_CSS = `
.fb-print { display: none; }
@media print {
  @page { size: A4; margin: 14mm; }
  body { background: #fff !important; padding: 0 !important; }
  body > *:not(.fb-print) { display: none !important; }
  .fb-print { display: block; }
  .fb-print .fb-sheet { break-after: page; }
  .fb-print .fb-sheet:last-child { break-after: auto; }
  .fb-print li, .fb-print tr, .fb-print footer { break-inside: avoid; }
  .fb-colors, .fb-colors * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
}`;

export default function FahrtenbuchApp() {
  const { phase, profile, days, syncProblem } = useFahrtenbuch();
  const [tab, setTab] = useState<Tab | null>(null);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    start();
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/fahrtenbuch-sw.js", { scope: "/fahrtenbuch" }).catch(() => undefined);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const office = profile?.member.role === "office";
  const active: Tab = tab && (office || !TABS.find((t) => t.id === tab)!.office) ? tab : office ? "office" : "today";
  const waiting = Object.values(days).filter((e) => e.dirty).length;

  async function leave() {
    if (hasUnsent() && !confirm("Es gibt noch nicht gesendete Einträge. Sie bleiben auf diesem Gerät und werden erst nach deiner nächsten Anmeldung gesendet. Trotzdem abmelden?")) return;
    setTab(null);
    await signOut();
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <style>{PRINT_CSS}</style>
      <header className="sticky top-0 z-30 bg-slate-900 text-white" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto flex min-h-14 max-w-3xl items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <p className="font-black leading-tight">Fahrtenbuch</p>
            {profile && <p className="truncate text-sm text-slate-300">{profile.member.full_name} · {profile.company.name}</p>}
          </div>
          {profile && (
            <button type="button" onClick={leave} aria-label="Abmelden" className="grid size-11 shrink-0 place-items-center rounded-xl active:bg-slate-700">
              <LogOut size={20} />
            </button>
          )}
        </div>
        {phase === "ready" && (!online || waiting > 0 || syncProblem) && (
          <p role="status" className="flex items-center justify-center gap-2 bg-amber-300 px-4 py-1.5 text-center text-sm font-semibold text-slate-900">
            {!online && <CloudOff size={16} aria-hidden />}
            {!online
              ? waiting ? "Kein Netz – alles ist auf dem Gerät gespeichert" : "Kein Netz – du kannst normal weiterarbeiten"
              : syncProblem ?? "Wird gesendet …"}
          </p>
        )}
      </header>

      <main className="mx-auto max-w-3xl p-4 pb-32">
        {phase === "loading" && (
          <div className="space-y-4 py-16 text-center">
            <p>Wird geladen …</p>
            {syncProblem && <Notice level="warn">{syncProblem}</Notice>}
          </div>
        )}
        {phase === "login" && <Login />}
        {phase === "onboard" && <Onboarding />}
        {phase === "inactive" && (
          <Card title="Zugang gesperrt">
            <p className="mb-4">Dein Büro hat diesen Zugang gesperrt. Bitte melde dich dort.</p>
            <Button variant="light" onClick={() => signOut()}>Abmelden</Button>
          </Card>
        )}
        {phase === "ready" && active === "today" && <Today />}
        {phase === "ready" && active === "history" && <History />}
        {phase === "ready" && active === "office" && <Office />}
        {phase === "ready" && active === "manage" && <Manage />}
      </main>

      {phase === "ready" && (
        <nav aria-label="Bereiche" className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
          <div className="mx-auto flex max-w-3xl">
            {TABS.filter((t) => office || !t.office).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-current={active === id ? "page" : undefined}
                onClick={() => { setTab(id); window.scrollTo(0, 0); }}
                className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-sm font-bold ${active === id ? "text-green-800" : "text-slate-600"}`}
              >
                <Icon size={24} aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
