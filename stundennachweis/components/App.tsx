"use client";

import { useEffect, useState } from "react";
import { Building2, CalendarDays, CircleUser, Clock, CloudOff, CloudUpload, Lock, LogOut, Settings, type LucideIcon } from "lucide-react";
import { hasUnsent, signOut, start, useStore } from "@/lib/store";
import { LegalLinks, Login, NewPassword, Onboarding, rememberInvite } from "./Access";
import Account from "./Account";
import Hours from "./Hours";
import Manage from "./Manage";
import Office from "./Office";
import Stamp from "./Stamp";
import { Button, Card, Notice } from "./ui";

type Tab = "stamp" | "hours" | "office" | "manage" | "account";

const TABS: { id: Tab; label: string; icon: LucideIcon; office?: boolean }[] = [
  { id: "stamp", label: "Stempeln", icon: Clock },
  { id: "hours", label: "Stunden", icon: CalendarDays },
  { id: "office", label: "Büro", icon: Building2, office: true },
  { id: "manage", label: "Team", icon: Settings, office: true },
  { id: "account", label: "Konto", icon: CircleUser },
];

// Eigene Druckregeln: nur die Nachweise, einer pro Seite.
const PRINT_CSS = `
.st-print { display: none; }
@media print {
  @page { size: A4; margin: 14mm; }
  body { background: #fff !important; padding: 0 !important; }
  body > *:not(.st-print) { display: none !important; }
  .st-print { display: block; }
  .st-print .st-sheet { break-after: page; }
  .st-print .st-sheet:last-child { break-after: auto; }
  .st-print tr, .st-print footer { break-inside: avoid; }
}`;

export default function App() {
  const { phase: stored, profile, shifts, syncProblem, recovery } = useStore();
  const phase = recovery ? "recovery" : stored;
  const [tab, setTab] = useState<Tab | null>(null);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    rememberInvite();
    start();
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const office = profile?.member.role === "office";
  const active: Tab = tab && (office || !TABS.find((t) => t.id === tab)!.office) ? tab : office ? "office" : "stamp";
  const waiting = Object.values(shifts).some((e) => e.dirty && !e.error);

  async function leave() {
    if (hasUnsent() && !confirm("Es gibt noch nicht gesendete Einträge. Sie bleiben auf diesem Gerät und werden erst nach deiner nächsten Anmeldung gesendet. Trotzdem abmelden?")) return;
    setTab(null);
    await signOut();
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <style>{PRINT_CSS}</style>
      <header className="sticky top-0 z-30 bg-slate-900 text-white" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto flex min-h-14 max-w-3xl items-center gap-3 px-4 py-2">
          <Clock size={26} aria-hidden className="shrink-0 text-brand" />
          <div className="min-w-0">
            <p className="truncate font-black leading-tight">{profile?.company.name ?? "Stundennachweis"}</p>
            {profile && <p className="truncate text-sm text-slate-300">{profile.member.full_name}</p>}
          </div>
        </div>
        {phase === "ready" && (!online || waiting || syncProblem) && (
          <p role="status" className="flex items-center justify-center gap-2 bg-brand px-4 py-1.5 text-center text-sm font-semibold text-slate-900">
            {online ? <CloudUpload size={16} aria-hidden /> : <CloudOff size={16} aria-hidden />}
            {!online
              ? waiting ? "Kein Netz – alles ist auf dem Gerät gespeichert" : "Kein Netz – du kannst trotzdem stempeln"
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
        {phase === "recovery" && <NewPassword />}
        {phase === "login" && <Login />}
        {phase === "onboard" && <Onboarding />}
        {phase === "inactive" && (
          <Card title="Zugang gesperrt" icon={Lock}>
            <p className="mb-4">Dein Büro hat diesen Zugang gesperrt. Bitte melde dich dort.</p>
            <Button variant="light" onClick={() => signOut()}><LogOut size={20} aria-hidden /> Abmelden</Button>
            <LegalLinks />
          </Card>
        )}
        {phase === "ready" && active === "stamp" && <Stamp />}
        {phase === "ready" && active === "hours" && <Hours />}
        {phase === "ready" && active === "office" && <Office />}
        {phase === "ready" && active === "manage" && <Manage />}
        {phase === "ready" && active === "account" && <Account onSignOut={leave} />}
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
                className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-1 border-t-4 text-xs font-bold sm:text-sm ${active === id ? "border-brand text-slate-900" : "border-transparent text-slate-600"}`}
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
