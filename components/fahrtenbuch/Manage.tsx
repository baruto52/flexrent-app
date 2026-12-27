"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { supabase } from "@/lib/fahrtenbuch/supabase";
import { refresh, useFahrtenbuch, type Member, type Vehicle } from "@/lib/fahrtenbuch/store";
import { Button, Card, Field, Notice } from "./ui";

async function call(fn: string, args: Record<string, unknown> = {}): Promise<boolean> {
  const { error } = await supabase.rpc(fn, args);
  if (error) toast.error(error.code === "P0001" ? error.message : "Das hat nicht geklappt. Bitte Eingabe und Netz prüfen.");
  else await refresh();
  return !error;
}

export default function Manage() {
  const { profile } = useFahrtenbuch();
  const { company, vehicles, userId } = profile!;
  const [members, setMembers] = useState<Member[]>([]);
  const [failed, setFailed] = useState(false);
  const [plate, setPlate] = useState("");
  const [label, setLabel] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("fb_members").select("*").order("full_name");
    setFailed(!!error);
    if (data) setMembers(data);
  }, []);
  useEffect(() => void load(), [load]);

  async function addVehicle(e: FormEvent) {
    e.preventDefault();
    if (await call("fb_save_vehicle", { p_id: null, p_plate: plate, p_label: label, p_active: true })) {
      setPlate("");
      setLabel("");
    }
  }

  const toggleVehicle = (v: Vehicle) =>
    call("fb_save_vehicle", { p_id: v.id, p_plate: v.plate, p_label: v.label, p_active: !v.active });

  async function setMember(m: Member, role: Member["role"], active: boolean) {
    if (await call("fb_set_member", { p_user: m.user_id, p_role: role, p_active: active })) await load();
  }

  async function invite() {
    const text = `Unser digitales Fahrtenbuch: ${location.origin}/fahrtenbuch\nFirmencode: ${company.join_code}`;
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
      <h1 className="text-2xl font-black">Verwaltung</h1>

      <Card title="Fahrer einladen">
        <p>Fahrer öffnen das Fahrtenbuch, legen ein Konto an und geben diesen Firmencode ein:</p>
        <p className="my-3 select-all text-3xl font-black tracking-widest">{company.join_code}</p>
        <div className="flex flex-wrap gap-2">
          <Button small onClick={invite}>Einladung teilen</Button>
          <Button small variant="light" onClick={() => call("fb_rotate_code")}>Neuen Code erzeugen</Button>
        </div>
        <p className="mt-2 text-sm text-slate-600">Ein neuer Code macht den alten ungültig. Bestehende Fahrer bleiben dabei.</p>
      </Card>

      <Card title="Team">
        {failed && <Notice level="alert">Das Team konnte nicht geladen werden.</Notice>}
        <ul className="divide-y divide-slate-200">
          {members.map((m) => (
            <li key={m.user_id} className="py-3">
              <p className="font-bold">{m.full_name}</p>
              <p className="text-sm text-slate-600">
                {m.role === "office" ? "Büro" : "Fahrer"}
                {!m.active && " · gesperrt"}
                {m.user_id === userId && " · das bist du"}
              </p>
              {m.user_id !== userId && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button small variant={m.active ? "danger" : "light"} onClick={() => setMember(m, m.role, !m.active)}>
                    {m.active ? "Zugang sperren" : "Zugang freigeben"}
                  </Button>
                  <Button small variant="light" onClick={() => setMember(m, m.role === "office" ? "driver" : "office", m.active)}>
                    {m.role === "office" ? "Nur noch Fahrer" : "Büro-Rechte geben"}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Fahrzeuge">
        <ul className="mb-4 divide-y divide-slate-200">
          {vehicles.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-3 py-3">
              <span>
                <span className="block font-bold">{v.plate}</span>
                <span className="block text-sm text-slate-600">
                  {[v.label, v.last_km !== null && `${v.last_km.toLocaleString("de-DE")} km`, !v.active && "stillgelegt"].filter(Boolean).join(" · ")}
                </span>
              </span>
              <Button small variant="light" onClick={() => toggleVehicle(v)}>{v.active ? "Stilllegen" : "Aktivieren"}</Button>
            </li>
          ))}
        </ul>
        <form onSubmit={addVehicle} className="space-y-3">
          <Field label="Kennzeichen" value={plate} onChange={(e) => setPlate(e.target.value)} required minLength={3} maxLength={15} placeholder="K-AB 1234" />
          <Field label="Bezeichnung (freiwillig)" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} placeholder="z. B. Sprinter weiß" />
          <Button type="submit">Fahrzeug hinzufügen</Button>
        </form>
      </Card>
    </div>
  );
}
