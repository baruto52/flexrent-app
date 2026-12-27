"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Building2, Check, Lock, LockOpen, RefreshCw, Share2, User, UserCog, UserPlus, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { refresh, useStore, type Member } from "@/lib/store";
import { Button, Card, Field, Notice } from "./ui";

async function call(fn: string, args: Record<string, unknown> = {}): Promise<boolean> {
  const { error } = await supabase.rpc(fn, args);
  if (error) toast.error(error.code === "P0001" ? error.message : "Das hat nicht geklappt. Bitte Eingabe und Netz prüfen.");
  else await refresh();
  return !error;
}

export default function Manage() {
  const { profile } = useStore();
  const { company, userId } = profile!;
  const [members, setMembers] = useState<Member[]>([]);
  const [failed, setFailed] = useState(false);
  const [firm, setFirm] = useState(company.name);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("st_members").select("*").order("full_name");
    setFailed(!!error);
    if (data) setMembers(data);
  }, []);
  useEffect(() => void load(), [load]);

  async function setMember(m: Member, role: Member["role"], active: boolean) {
    if (await call("st_set_member", { p_user: m.user_id, p_role: role, p_active: active })) await load();
  }

  async function invite() {
    const text = `Stundennachweis ${company.name}: ${location.origin}/?firma=${company.join_code}\nFirmencode: ${company.join_code}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success("Einladung kopiert");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error("Bitte den Code von Hand weitergeben.");
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">Team</h1>

      <Card title="Mitarbeiter einladen" icon={UserPlus}>
        <p>Mitarbeiter öffnen die App, legen ein Konto an und geben diesen Firmencode ein:</p>
        <p className="my-3 select-all break-all text-3xl font-black tracking-widest">{company.join_code}</p>
        <div className="flex flex-wrap gap-2">
          <Button small onClick={invite}><Share2 size={18} aria-hidden /> Einladung teilen</Button>
          <Button small variant="light" onClick={() => call("st_rotate_code")}><RefreshCw size={18} aria-hidden /> Neuen Code erzeugen</Button>
        </div>
        <p className="mt-2 text-sm text-slate-600">Ein neuer Code macht den alten ungültig. Wer schon dabei ist, bleibt dabei.</p>
      </Card>

      <Card title="Mitarbeiter" icon={Users}>
        {failed && <Notice level="alert">Das Team konnte nicht geladen werden.</Notice>}
        <ul className="divide-y divide-slate-200">
          {members.map((m) => (
            <li key={m.user_id} className="py-3">
              <p className="flex items-center gap-2 font-bold">{m.role === "office" ? <Building2 size={18} aria-hidden /> : <User size={18} aria-hidden />} {m.full_name}</p>
              <p className="text-sm text-slate-600">
                {m.role === "office" ? "Büro" : "Mitarbeiter"}
                {!m.active && " · gesperrt"}
                {m.user_id === userId && " · das bist du"}
              </p>
              {m.user_id !== userId && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button small variant={m.active ? "danger" : "light"} onClick={() => setMember(m, m.role, !m.active)}>
                    {m.active ? <><Lock size={18} aria-hidden /> Zugang sperren</> : <><LockOpen size={18} aria-hidden /> Zugang freigeben</>}
                  </Button>
                  <Button small variant="light" onClick={() => setMember(m, m.role === "office" ? "worker" : "office", m.active)}>
                    <UserCog size={18} aria-hidden /> {m.role === "office" ? "Büro-Rechte entziehen" : "Büro-Rechte geben"}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Firma" icon={Building2}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await call("st_rename_company", { p_name: firm })) toast.success("Firmenname gespeichert");
          }}
        >
          <Field label="Name der Firma" icon={Building2} hint="Steht auf dem Stundennachweis." required minLength={2} maxLength={120} value={firm} onChange={(e) => setFirm(e.target.value)} />
          <Button type="submit" small disabled={firm.trim() === company.name}><Check size={18} aria-hidden /> Firmenname speichern</Button>
        </form>
      </Card>
    </div>
  );
}
