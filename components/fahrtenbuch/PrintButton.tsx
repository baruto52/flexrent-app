"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { Printer } from "lucide-react";
import type { DayDoc } from "@/lib/fahrtenbuch/logic";
import DaySheet from "./DaySheet";
import { Button } from "./ui";

export interface PrintItem {
  doc: DayDoc;
  driver: string;
}

/** Druckt ein Blatt pro Seite; "Als PDF sichern" bietet der Druckdialog an. */
export default function PrintButton({
  label, company, load,
}: { label: string; company: string; load: () => PrintItem[] | Promise<PrintItem[]> }) {
  const [items, setItems] = useState<PrintItem[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!items) return;
    const done = () => setItems(null);
    window.addEventListener("afterprint", done);
    // Unterschriften müssen dekodiert sein, sonst fehlen sie im Ausdruck.
    const images = [...document.querySelectorAll<HTMLImageElement>(".fb-print img")];
    let live = true;
    void Promise.allSettled(images.map((i) => i.decode())).then(() => live && window.print());
    return () => {
      live = false;
      window.removeEventListener("afterprint", done);
    };
  }, [items]);

  async function print() {
    setBusy(true);
    try {
      const list = await load();
      if (list.length) setItems(list);
      else toast("Hier gibt es nichts zu drucken.");
    } catch {
      toast.error("Die Blätter konnten nicht geladen werden.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="light" small onClick={print} disabled={busy}>
        <Printer size={18} aria-hidden /> {label}
      </Button>
      {items &&
        createPortal(
          <div className="fb-print">
            {items.map((i) => (
              <DaySheet key={`${i.driver}-${i.doc.day}`} {...i} company={company} now={Date.now()} />
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
