"use client";

import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import type { EventType, Hint } from "@/lib/fahrtenbuch/logic";

const VARIANT = {
  primary: "bg-green-700 text-white active:bg-green-800",
  dark: "bg-slate-900 text-white active:bg-slate-700",
  light: "bg-white text-slate-900 ring-1 ring-inset ring-slate-300 active:bg-slate-100",
  danger: "bg-white text-red-700 ring-1 ring-inset ring-red-300 active:bg-red-50",
};

export function Button({
  variant = "primary",
  small,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANT; small?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 font-bold transition disabled:opacity-40
        focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900
        ${small ? "min-h-11 rounded-xl px-4 text-sm" : "min-h-14 w-full rounded-2xl px-5 text-lg"}
        ${VARIANT[variant]} ${className}`}
    />
  );
}

export const fieldClass =
  "block w-full min-h-12 rounded-xl bg-white px-3 text-base text-slate-900 ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-green-700";

export function Field({ label, hint, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-700">{label}</span>
      <input {...props} className={fieldClass} />
      {hint && <span className="mt-1 block text-sm text-slate-600">{hint}</span>}
    </label>
  );
}

export function Card({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Notice({ level, children }: { level: Hint["level"] | "ok"; children: ReactNode }) {
  const tone = {
    alert: "bg-red-50 text-red-900 ring-red-300",
    warn: "bg-amber-50 text-amber-900 ring-amber-300",
    ok: "bg-green-50 text-green-900 ring-green-300",
  }[level];
  return (
    <div role={level === "alert" ? "alert" : "status"} className={`rounded-xl p-3 font-semibold ring-1 ${tone}`}>
      {children}
    </div>
  );
}

export const ACTIVITY_COLOR: Record<EventType, string> = {
  lenken: "#1d4ed8",
  arbeit: "#b45309",
  bereitschaft: "#7e22ce",
  pause: "#15803d",
  ende: "#cbd5e1",
};

/** Aktuelle Zeit, regelmäßig aktualisiert. Nur unterhalb der Ladeanzeige verwenden. */
export function useNow(every = 10_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, every);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [every]);
  return now;
}
