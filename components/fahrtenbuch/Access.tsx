"use client";

import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/fahrtenbuch/supabase";
import { refresh, signOut } from "@/lib/fahrtenbuch/store";
import { Button, Card, Field, Notice } from "./ui";

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: "E-Mail oder Passwort stimmt nicht.",
  email_not_confirmed: "Bitte zuerst den Link in der Bestätigungs-E-Mail öffnen.",
  user_already_exists: "Für diese E-Mail gibt es schon ein Konto. Bitte anmelden.",
  weak_password: "Das Passwort ist zu einfach.",
  over_request_rate_limit: "Zu viele Versuche. Bitte kurz warten.",
  over_email_send_rate_limit: "Gerade können keine Bestätigungs-E-Mails verschickt werden. Bitte später erneut versuchen oder im Büro melden.",
  email_address_not_authorized: "An diese Adresse kann keine Bestätigungs-E-Mail verschickt werden. Bitte im Büro melden.",
  email_address_invalid: "Diese E-Mail-Adresse ist nicht gültig.",
};

export function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const fail = (e: { code?: string }) =>
    setError(AUTH_ERRORS[e.code ?? ""] ?? "Das hat nicht geklappt. Bitte Eingabe und Netz prüfen.");

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInfo("");
    const result =
      mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/fahrtenbuch` } });
    setBusy(false);
    if (result.error) return fail(result.error);
    if (!result.data.session) {
      setMode("in");
      return setInfo("Wir haben dir eine E-Mail geschickt. Öffne den Link darin und melde dich dann hier an.");
    }
    await refresh();
  }

  return (
    <Card title={mode === "in" ? "Anmelden" : "Konto anlegen"}>
      <form onSubmit={send} className="space-y-4">
        <Field label="E-Mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field
          label="Passwort"
          type="password"
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          required
          minLength={mode === "in" ? undefined : 8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint={mode === "up" ? "Mindestens 8 Zeichen" : undefined}
        />
        {error && <Notice level="alert">{error}</Notice>}
        {info && <Notice level="ok">{info}</Notice>}
        <Button type="submit" disabled={busy}>{mode === "in" ? "Anmelden" : "Konto anlegen"}</Button>
        <Button variant="light" onClick={() => { setMode(mode === "in" ? "up" : "in"); setError(""); }}>
          {mode === "in" ? "Neu hier? Konto anlegen" : "Ich habe schon ein Konto"}
        </Button>
      </form>
    </Card>
  );
}

export function Onboarding() {
  const [mode, setMode] = useState<"join" | "create">("join");
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } =
      mode === "join"
        ? await supabase.rpc("fb_join_company", { p_code: value, p_full_name: name })
        : await supabase.rpc("fb_create_company", { p_name: value, p_full_name: name });
    setBusy(false);
    if (error) return setError(error.code === "P0001" ? error.message : "Das hat nicht geklappt. Bitte Eingabe und Netz prüfen.");
    await refresh();
  }

  const pick = (m: typeof mode) => {
    setMode(m);
    setValue("");
    setError("");
  };

  return (
    <Card title="Willkommen">
      <div className="mb-4 grid grid-cols-2 gap-2">
        <Button small variant={mode === "join" ? "dark" : "light"} aria-pressed={mode === "join"} onClick={() => pick("join")}>Ich bin Fahrer</Button>
        <Button small variant={mode === "create" ? "dark" : "light"} aria-pressed={mode === "create"} onClick={() => pick("create")}>Firma anlegen</Button>
      </div>
      <form onSubmit={send} className="space-y-4">
        <Field label="Dein Vor- und Nachname" hint="Steht so auf jedem Tagesblatt." autoComplete="name" required minLength={3} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        {mode === "join" ? (
          <Field label="Firmencode" hint="Bekommst du von deinem Büro." autoCapitalize="characters" autoComplete="off" required value={value} onChange={(e) => setValue(e.target.value)} />
        ) : (
          <Field label="Name der Firma" autoComplete="organization" required minLength={2} maxLength={120} value={value} onChange={(e) => setValue(e.target.value)} />
        )}
        {error && <Notice level="alert">{error}</Notice>}
        <Button type="submit" disabled={busy}>{mode === "join" ? "Loslegen" : "Firma anlegen"}</Button>
        <Button variant="light" onClick={() => signOut()}>Abmelden</Button>
      </form>
    </Card>
  );
}
