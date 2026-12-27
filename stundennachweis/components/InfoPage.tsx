import Link from "next/link";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function InfoPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="bg-slate-900 text-white" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto flex min-h-14 max-w-3xl items-center gap-2 px-4">
          <Link href="/" aria-label="Zurück zur App" className="grid size-11 place-items-center rounded-xl active:bg-slate-700">
            <ArrowLeft size={22} />
          </Link>
          <h1 className="text-lg font-black">{title}</h1>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-4 p-4 pb-16">{children}</main>
    </div>
  );
}

export function Section({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <h2 className="mb-2 flex items-center gap-2 text-lg font-bold">
        <Icon size={20} aria-hidden className="shrink-0 text-slate-500" /> {title}
      </h2>
      <div className="space-y-2 [&_a]:font-semibold [&_a]:underline [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">{children}</div>
    </section>
  );
}
