"use client";

import { useRef, useState, type PointerEvent } from "react";

const W = 600;
const H = 200;

/** Unterschriftsfeld für Finger, Stift oder Maus. */
export default function Signature({ onChange }: { onChange: (png: string | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const length = useRef(0);
  const last = useRef({ x: 0, y: 0 });
  const [empty, setEmpty] = useState(true);

  function point(e: PointerEvent) {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  function move(e: PointerEvent) {
    if (!drawing.current) return;
    const p = point(e);
    const ctx = canvas.current!.getContext("2d")!;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    length.current += Math.hypot(p.x - last.current.x, p.y - last.current.y);
    last.current = p;
    setEmpty(false);
  }

  function up() {
    if (!drawing.current) return;
    drawing.current = false;
    // Ein versehentlicher Tipp ist keine Unterschrift.
    if (length.current > 80) onChange(canvas.current!.toDataURL("image/png"));
  }

  function clear() {
    canvas.current!.getContext("2d")!.clearRect(0, 0, W, H);
    length.current = 0;
    setEmpty(true);
    onChange(null);
  }

  return (
    <div>
      <div className="relative">
        <canvas
          ref={canvas}
          width={W}
          height={H}
          aria-label="Unterschriftsfeld"
          className="block aspect-[3/1] w-full touch-none rounded-xl bg-slate-50 ring-1 ring-inset ring-slate-300"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drawing.current = true;
            last.current = point(e);
          }}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
        {empty && (
          <span className="pointer-events-none absolute inset-0 grid place-items-center text-slate-500">
            Hier mit dem Finger unterschreiben
          </span>
        )}
      </div>
      <button type="button" onClick={clear} disabled={empty} className="min-h-11 px-1 text-sm font-semibold underline disabled:opacity-40">
        Unterschrift löschen
      </button>
    </div>
  );
}
