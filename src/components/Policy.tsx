import type { ReactNode } from "react";
import { display, label, meta } from "@/components/editorial";
import { POLICY_DATE } from "@/lib/site";

// Shared layout for the terms and the privacy policy: a serif title, numbered plain-language sections.
export function PolicyPage({ kicker, title, intro, children, dated = true }: { kicker: string; title: string; intro: ReactNode; children: ReactNode; dated?: boolean }) {
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-2xl px-6 pb-24 pt-10">
        <header className="border-b border-zinc-700 pb-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <span className={label}>{kicker}</span>
            {dated && <span className={meta}>In effect from {POLICY_DATE}</span>}
          </div>
          <h1 className="mt-3 text-4xl leading-tight tracking-tight sm:text-5xl" style={display}>{title}</h1>
          <p className="mt-4 text-base leading-relaxed text-zinc-300">{intro}</p>
        </header>
        {children}
      </div>
    </main>
  );
}

export function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="border-b border-zinc-800 py-6">
      <h2 className="flex items-baseline gap-4">
        <span className="w-6 shrink-0 text-2xl leading-none text-zinc-400" style={display}>{n}</span>
        <span className="text-2xl leading-tight text-zinc-100" style={display}>{title}</span>
      </h2>
      <div className="mt-3 space-y-3 pl-10 text-[15px] leading-relaxed text-zinc-300 [&_a]:text-accent [&_a:hover]:underline [&_li]:mt-1.5 [&_strong]:font-semibold [&_strong]:text-zinc-100 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </section>
  );
}
