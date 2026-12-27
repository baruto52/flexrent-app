"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { Printer } from "lucide-react";
import Timesheet, { type Sheet } from "./Timesheet";
import { Button } from "./ui";

/** Druckt einen Nachweis pro Seite; „Als PDF sichern“ bietet der Druckdialog an. */
export default function PrintButton({ sheets }: { sheets: Sheet[] }) {
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done);
    window.print();
    return () => window.removeEventListener("afterprint", done);
  }, [printing]);

  return (
    <>
      <Button variant="light" small onClick={() => (sheets.length ? setPrinting(true) : toast("Hier gibt es nichts zu drucken."))}>
        <Printer size={18} aria-hidden /> Drucken / PDF
      </Button>
      {printing && createPortal(<div className="st-print">{sheets.map(({ key, ...s }) => <Timesheet key={key} {...s} />)}</div>, document.body)}
    </>
  );
}
