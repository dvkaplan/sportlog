// Shared pieces of the site's look: serif headings, hairline rules, small-caps
// labels, no boxes. Pages build from these so they stay consistent.
import Link from "next/link";
import type { ReactNode } from "react";

export const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
export const label = "text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-100";
export const meta = "text-[11px] uppercase tracking-[0.12em] text-zinc-400";
/** Text-style button: small caps with a coral underline. */
export const action = "border-b border-accent pb-0.5 text-xs font-semibold uppercase tracking-[0.15em] text-accent transition hover:text-zinc-100 disabled:opacity-50";
/** Quieter text-style button for secondary actions. */
export const quiet = "border-b border-zinc-600 pb-0.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-200 transition hover:border-accent hover:text-accent disabled:opacity-50";
/** Underlined text field. */
export const field = "w-full border-0 border-b border-zinc-700 bg-transparent px-0 py-2 text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-accent";

export function SectionTitle({ children, right, className = "mt-10" }: { children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={`${className} flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-zinc-700 pb-2`}>
      <h2 className="text-2xl leading-none text-zinc-100" style={display}>{children}</h2>
      {right}
    </div>
  );
}

/** Top of a player, coach, fighter or team page. */
export function EntityHeader({ kicker, title, image, lines, actions, children }: {
  kicker: ReactNode; title: string; image?: ReactNode; lines?: ReactNode[]; actions?: ReactNode; children?: ReactNode;
}) {
  const shown = (lines ?? []).filter(Boolean);
  return (
    <header className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-zinc-700 pb-3">
        <span className={label}>{kicker}</span>
        {actions}
      </div>
      <div className="flex items-center gap-5 pt-5 sm:gap-6">
        {image}
        <div className="min-w-0">
          <h1 className="text-4xl leading-tight tracking-tight text-zinc-100 sm:text-5xl" style={display}>{title}</h1>
          {shown.map((l, i) => <p key={i} className={`mt-1.5 ${i === 0 ? "text-xs uppercase tracking-[0.12em] text-zinc-300" : meta}`}>{l}</p>)}
          {children}
        </div>
      </div>
    </header>
  );
}

/** One ruled row that links somewhere, with an optional small picture and a right-hand note. */
export function RuledLink({ href, title, sub, right, img, contain }: {
  href: string; title: ReactNode; sub?: ReactNode; right?: ReactNode; img?: string | null; contain?: boolean;
}) {
  return (
    <Link href={href} className="group flex items-center gap-3 border-b border-zinc-800 py-2.5 transition hover:bg-zinc-900">
      {img !== undefined && (img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" className={`h-9 w-9 shrink-0 ${contain ? "object-contain" : "object-cover object-top"}`} />
      ) : (
        <span className="h-9 w-9 shrink-0 bg-zinc-900" />
      ))}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium leading-tight text-zinc-100 group-hover:text-accent">{title}</span>
        {sub ? <span className={`mt-0.5 block truncate ${meta}`}>{sub}</span> : null}
      </span>
      {right ? <span className="shrink-0 text-lg leading-none text-zinc-100" style={display}>{right}</span> : null}
    </Link>
  );
}

/** "Fan lists featuring ..." as a flat section. */
export function FanLists({ title, hits, empty }: { title: string; hits: { list_id: string; position: number; title: string }[]; empty?: ReactNode }) {
  if (hits.length === 0 && !empty) return null;
  return (
    <section>
      <SectionTitle>{title}</SectionTitle>
      {hits.length > 0
        ? hits.map((h, i) => <RuledLink key={i} href={`/lists/${h.list_id}`} title={h.title} right={`No. ${h.position}`} />)
        : <p className="py-4 text-sm text-zinc-400">{empty}</p>}
    </section>
  );
}
