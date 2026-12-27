"use client";

import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { Building2, Check, DoorOpen, Info, Lock, LogOut, Mail, Trash2, User } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { hasUnsent, refresh, signOut, useStore } from "@/lib/store";
import { authError, LegalLinks } from "./Access";
import { Button, Card, Field } from "./ui";

const OFFLINE = "Das hat nicht geklappt. Bitte Eingabe und Netz prüfen.";

/** Eigenes Konto: Name, E-Mail, Passwort, Firma verlassen, löschen. */
export default function Account({ onSignOut }: { onSignOut: () => void }) {
  const { profile } = useStore();
  const { member, company, email } = profile!;
  const [name, setName] = useState(member.full_name);
  const [mail, setMail] = useState(email);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [danger, setDanger] = useState<null | "leave" | "delete">(null);
  const [last, setLast] = useState(false);
  const [confirmName, setConfirmName] = useState("");
  const [busy, setBusy] = useState(false);

  /** Führt eine Aktion aus und meldet das Ergebnis. */
  const run = (job: () => Promise<string | null>, done: string) => async (e?: FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    const problem = await job().catch(() => OFFLINE);
    setBusy(false);
    if (problem) toast.error(problem);
    else if (done) toast.success(done);
  };

  async function rpc(fn: string, args: Record<string, unknown> = {}) {
    const { error } = await supabase.rpc(fn, args);
    return error ? (error.code === "P0001" ? error.message : OFFLINE) : null;
  }

  const saveName = run(async () => {
    const problem = await rpc("st_set_name", { p_full_name: name });
    if (!problem) await refresh();
    return problem;
  }, "Name gespeichert");

  const saveMail = run(async () => {
    const { data, error } = await supabase.auth.updateUser({ email: mail.trim() }, { emailRedirectTo: location.origin });
    if (error) return authError(error);
    if (data.user.email?.toLowerCase() === mail.trim().toLowerCase()) toast.success("E-Mail geändert");
    else toast("Bitte die Änderung über den Link in deiner E-Mail bestätigen.");
    await refresh();
    return null;
  }, "");

  const savePassword = run(async () => {
    // Wer nur kurz das offene Handy in der Hand hat, soll das Passwort nicht ändern können.
    const check = await supabase.auth.signInWithPassword({ email, password: current });
    if (check.error) return check.error.code === "invalid_credentials" ? "Das bisherige Passwort stimmt nicht." : authError(check.error);
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) return authError(error);
    setCurrent("");
    setNext("");
    return null;
  }, "Passwort geändert");

  async function openDanger(kind: "leave" | "delete") {
    if (hasUnsent()) return void toast.error("Es gibt noch nicht gesendete Einträge. Bitte zuerst mit Netz öffnen und kurz warten.");
    const { data, error } = await supabase.rpc("st_is_last_office");
    if (error) return void toast.error(OFFLINE);
    setLast(data === true);
    setConfirmName("");
    setDanger(kind);
  }

  const leave = run(async () => {
    const problem = await rpc("st_leave_company");
    if (!problem) await refresh();
    return problem;
  }, "");

  const remove = run(async () => {
    const problem = await rpc("st_delete_account", { p_company_name: confirmName });
    if (!problem) await signOut();
    return problem;
  }, "");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Konto</h1>

      <Card title="Name" icon={User}>
        <form onSubmit={saveName} className="space-y-3">
          <Field label="Vor- und Nachname" icon={User} hint="Gilt für neue Schichten. Bestätigte bleiben, wie sie sind." required minLength={3} maxLength={120} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" small disabled={busy || name.trim() === member.full_name}><Check size={18} aria-hidden /> Name speichern</Button>
        </form>
      </Card>

      <Card title="E-Mail" icon={Mail}>
        <form onSubmit={saveMail} className="space-y-3">
          <Field label="E-Mail-Adresse" icon={Mail} type="email" required autoComplete="email" value={mail} onChange={(e) => setMail(e.target.value)} />
          <Button type="submit" small disabled={busy || mail.trim() === email}><Check size={18} aria-hidden /> E-Mail speichern</Button>
        </form>
      </Card>

      <Card title="Passwort ändern" icon={Lock}>
        <form onSubmit={savePassword} className="space-y-3">
          <Field label="Bisheriges Passwort" icon={Lock} type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <Field label="Neues Passwort" icon={Lock} type="password" required minLength={8} hint="Mindestens 8 Zeichen" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          <Button type="submit" small disabled={busy}><Check size={18} aria-hidden /> Passwort speichern</Button>
        </form>
      </Card>

      <Card title="Firma" icon={Building2}>
        <p className="mb-3">Du gehörst zu <strong>{company.name}</strong>.</p>
        {danger === "leave" ? (
          <div className="space-y-3">
            <p>Deine Stunden bleiben bei der Firma. Speichere sie vorher unter „Stunden“ als PDF, wenn du sie selbst brauchst.</p>
            <Button variant="danger" disabled={busy} onClick={() => leave()}><DoorOpen size={20} aria-hidden /> Firma jetzt verlassen</Button>
            <Button variant="light" onClick={() => setDanger(null)}>Abbrechen</Button>
          </div>
        ) : (
          <Button small variant="light" onClick={() => openDanger("leave")}><DoorOpen size={18} aria-hidden /> Firma verlassen</Button>
        )}
      </Card>

      <Card title="Konto löschen" icon={Trash2}>
        {danger === "delete" ? (
          <form onSubmit={remove} className="space-y-3">
            {last ? (
              <>
                <p>
                  Du bist der einzige Büro-Zugang. Mit deinem Konto werden <strong>die ganze Firma „{company.name}“ und alle Stundennachweise
                  endgültig gelöscht</strong>. Speichere vorher alles als PDF, die Firma muss die Nachweise aufbewahren.
                </p>
                <Field label="Zum Bestätigen den Firmennamen eintippen" icon={Building2} required autoComplete="off" value={confirmName} onChange={(e) => setConfirmName(e.target.value)} />
              </>
            ) : (
              <p>Dein Konto wird endgültig gelöscht. Deine Stunden bleiben bei der Firma, weil sie diese aufbewahren muss. Speichere sie vorher unter „Stunden“ als PDF, wenn du sie selbst brauchst.</p>
            )}
            <Button type="submit" variant="danger" disabled={busy}><Trash2 size={20} aria-hidden /> Endgültig löschen</Button>
            <Button variant="light" onClick={() => setDanger(null)}>Abbrechen</Button>
          </form>
        ) : (
          <Button small variant="danger" onClick={() => openDanger("delete")}><Trash2 size={18} aria-hidden /> Konto löschen</Button>
        )}
      </Card>

      <Card title="Informationen" icon={Info}>
        <LegalLinks />
      </Card>

      <Button variant="dark" onClick={onSignOut}><LogOut size={20} aria-hidden /> Abmelden</Button>
    </div>
  );
}
