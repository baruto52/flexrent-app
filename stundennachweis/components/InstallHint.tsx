"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";
import { Button, Card } from "./ui";

type InstallEvent = Event & { prompt: () => Promise<unknown> };

/** Hilft, die App auf den Home-Bildschirm zu legen; dort geöffnet, verschwindet der Hinweis. */
export default function InstallHint() {
  const [device, setDevice] = useState<null | "ios" | "android">(null);
  const [event, setEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const installed = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    if (installed) return;
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) setDevice("ios");
    else if (/Android/.test(navigator.userAgent)) setDevice("android");
    const offer = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const done = () => { setEvent(null); setDevice(null); };
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  if (!device && !event) return null;
  return (
    <Card title="Auf den Home-Bildschirm" icon={Smartphone}>
      {event ? (
        <Button variant="dark" onClick={() => void event.prompt()}><Download size={20} aria-hidden /> App installieren</Button>
      ) : device === "ios" ? (
        <p>In Safari unten auf <strong>Teilen</strong> und dann auf <strong>Zum Home-Bildschirm</strong> tippen. Danach die App von dort öffnen und anmelden.</p>
      ) : (
        <p>In Chrome oben rechts auf <strong>⋮</strong> und dann auf <strong>Zum Startbildschirm hinzufügen</strong> tippen.</p>
      )}
    </Card>
  );
}
