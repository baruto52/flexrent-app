"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Building2, Check, CircleHelp, KeyRound, Lock, LogIn, LogOut, Mail, Send, User, UserPlus, Warehouse } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { endRecovery, refresh, signOut } from "@/lib/store";
import InstallHint from "./InstallHint";
import { Button, Card, Field, Notice } from "./ui";

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: "E-Mail oder Passwort stimmt nicht.",
  email_not_confirmed: "Bitte zuerst den Link in der Bestätigungs-E-Mail öffnen.",
  user_already_exists: "Für diese E-Mail gibt es schon ein Konto. Bitte anmelden.",
  email_exists: "Für diese E-Mail gibt es schon ein Konto.",
  weak_password: "Das Passwort ist zu einfach.",
  same_password: "Das ist dein bisheriges Passwort. Bitte ein anderes wählen.",
  otp_expired: "Der Code stimmt nicht oder ist abgelaufen.",
  over_request_rate_limit: "Zu viele Versuche. Bitte kurz warten.",
  over_email_send_rate_limit: "Gerade können keine E-Mails verschickt werden. Bitte später erneut versuchen.",
  email_address_not_authorized: "An diese Adresse kann noch keine E-Mail verschickt werden. Bitte im Büro melden.",
  email_address_invalid: "Diese E-Mail-Adresse ist nicht gültig.",
};

export const authError = (e: { code?: string }) =>
  AUTH_ERRORS[e.code ?? ""] ?? "Das hat nicht geklappt. Bitte Eingabe und Netz prüfen.";

const INVITE_KEY = "st:einladung";

/** Firmencode aus dem Einladungslink (?firma=…), bleibt bis nach dem Anmelden erhalten. */
export function rememberInvite() {
  const url = new URL(location.href);
  const code = url.searchParams.get("firma");
  if (!code) return;
  localStorage.setItem(INVITE_KEY, code.slice(0, 20));
  url.searchParams.delete("firma");
  history.replaceState(null, "", url);
}

export function LegalLinks() {
  return (
    <nav aria-label="Informationen" className="flex flex-wrap justify-center gap-x-5 text-sm font-semibold text-slate-600">
      {[["/hilfe", "Hilfe"], ["/datenschutz", "Datenschutz"], ["/impressum", "Impressum"]].map(([href, text]) => (
        <Link key={href} href={href} className="inline-flex min-h-11 items-center underline">{text}</Link>
      ))}
    </nav>
  );
}

type Mode = "in" | "up" | "forgot" | "code";

const TITLE: Record<Mode, string> = {
  in: "Anmelden",
  up: "Konto anlegen",
  forgot: "Passwort vergessen",
  code: "Code eingeben",
};

export function Login() {
  const [mode, setMode] = useState<Mode>("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const go = (m: Mode) => {
    setMode(m);
    setError("");
    setInfo("");
  };

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInfo("");
    const problem = await submit();
    setBusy(false);
    if (problem) setError(authError(problem));
  }

  async function submit() {
    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
      if (error) return error;
      go("code");
      setInfo("Wenn es zu dieser Adresse ein Konto gibt, ist jetzt eine E-Mail unterwegs. Schau auch im Spam-Ordner nach.");
      return null;
    }
    if (mode === "code") {
      // Löst PASSWORD_RECOVERY aus, danach erscheint das Formular fürs neue Passwort.
      const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: "recovery" });
      return error;
    }
    const { data, error } =
      mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } });
    if (error) return error;
    if (!data.session) {
      go("in");
      setInfo("Wir haben dir eine E-Mail geschickt. Öffne den Link darin und melde dich dann hier an.");
      return null;
    }
    await refresh();
    return null;
  }

  return (
    <div className="space-y-4">
      <InstallHint />
      <Card title={TITLE[mode]} icon={mode === "in" ? LogIn : mode === "up" ? UserPlus : KeyRound}>
        <form onSubmit={send} className="space-y-4">
          {mode === "forgot" && <p>Gib deine E-Mail ein. Du bekommst einen Code, mit dem du ein neues Passwort setzt.</p>}
          <Field label="E-Mail" icon={Mail} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {(mode === "in" || mode === "up") && (
            <Field
              label="Passwort"
              icon={Lock}
              type="password"
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              required
              minLength={mode === "in" ? undefined : 8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint={mode === "up" ? "Mindestens 8 Zeichen" : undefined}
            />
          )}
          {mode === "code" && (
            <Field
              label="Code aus der E-Mail"
              icon={KeyRound}
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              hint="Steht in der E-Mail statt des Codes ein Link? Dann öffne ihn in diesem Browser."
            />
          )}
          {error && <Notice level="alert">{error}</Notice>}
          {info && <Notice level="ok">{info}</Notice>}
          {mode === "up" && (
            <p className="text-sm text-slate-600">
              Wie wir mit deinen Daten umgehen, steht unter <Link href="/datenschutz" className="underline">Datenschutz</Link>.
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {mode === "in" && <><LogIn size={20} aria-hidden /> Anmelden</>}
            {mode === "up" && <><UserPlus size={20} aria-hidden /> Konto anlegen</>}
            {mode === "forgot" && <><Send size={20} aria-hidden /> Code anfordern</>}
            {mode === "code" && <><Check size={20} aria-hidden /> Code prüfen</>}
          </Button>
          {mode === "in" && (
            <Button variant="light" onClick={() => go("forgot")}>
              <CircleHelp size={20} aria-hidden /> Passwort vergessen?
            </Button>
          )}
          <Button variant="light" onClick={() => go(mode === "in" ? "up" : "in")}>
            {mode === "in" ? <><UserPlus size={20} aria-hidden /> Neu hier? Konto anlegen</> : <><LogIn size={20} aria-hidden /> Zur Anmeldung</>}
          </Button>
        </form>
      </Card>
      <LegalLinks />
    </div>
  );
}

/** Nach „Passwort vergessen“: neues Passwort festlegen. */
export function NewPassword() {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(authError(error));
    await endRecovery();
  }

  return (
    <Card title="Neues Passwort" icon={KeyRound}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Neues Passwort" icon={Lock} type="password" autoComplete="new-password" required minLength={8} hint="Mindestens 8 Zeichen" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <Notice level="alert">{error}</Notice>}
        <Button type="submit" disabled={busy}><Check size={20} aria-hidden /> Passwort speichern</Button>
      </form>
    </Card>
  );
}

export function Onboarding() {
  const [mode, setMode] = useState<"join" | "create">("join");
  const [name, setName] = useState("");
  const [value, setValue] = useState(() => localStorage.getItem(INVITE_KEY) ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } =
      mode === "join"
        ? await supabase.rpc("st_join_company", { p_code: value, p_full_name: name })
        : await supabase.rpc("st_create_company", { p_name: value, p_full_name: name });
    setBusy(false);
    if (error) return setError(error.code === "P0001" ? error.message : "Das hat nicht geklappt. Bitte Eingabe und Netz prüfen.");
    localStorage.removeItem(INVITE_KEY);
    await refresh();
  }

  const pick = (m: typeof mode) => {
    setMode(m);
    setValue(m === "join" ? localStorage.getItem(INVITE_KEY) ?? "" : "");
    setError("");
  };

  return (
    <Card title="Willkommen" icon={Warehouse}>
      <div className="mb-4 grid grid-cols-2 gap-2">
        <Button small variant={mode === "join" ? "dark" : "light"} aria-pressed={mode === "join"} onClick={() => pick("join")}><User size={18} aria-hidden /> Mitarbeiter</Button>
        <Button small variant={mode === "create" ? "dark" : "light"} aria-pressed={mode === "create"} onClick={() => pick("create")}><Building2 size={18} aria-hidden /> Firma anlegen</Button>
      </div>
      <form onSubmit={send} className="space-y-4">
        <Field label="Dein Vor- und Nachname" icon={User} hint="Steht so auf deinem Stundennachweis." autoComplete="name" required minLength={3} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        {mode === "join" ? (
          <Field label="Firmencode" icon={KeyRound} hint="Bekommst du von deinem Büro." autoCapitalize="characters" autoComplete="off" required value={value} onChange={(e) => setValue(e.target.value)} />
        ) : (
          <Field label="Name der Firma" icon={Building2} autoComplete="organization" required minLength={2} maxLength={120} value={value} onChange={(e) => setValue(e.target.value)} />
        )}
        {error && <Notice level="alert">{error}</Notice>}
        <Button type="submit" disabled={busy}><Check size={20} aria-hidden /> {mode === "join" ? "Loslegen" : "Firma anlegen"}</Button>
        <Button variant="light" onClick={() => signOut()}><LogOut size={20} aria-hidden /> Abmelden</Button>
      </form>
    </Card>
  );
}
