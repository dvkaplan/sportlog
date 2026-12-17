import Link from "next/link";
import { getDebates, getHeadlines } from "@/lib/community";
import HideIfBlocked from "@/components/HideIfBlocked";
import NewDebateForm from "@/components/NewDebateForm";

export const revalidate = 60;
const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
const day = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" }); };

export default async function DebatesPage() {
  const [debates, headlines] = await Promise.all([getDebates(40), getHeadlines(24)]);
  const head = "border-b border-zinc-700 pb-2 text-2xl leading-none";

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <h1 className="text-5xl leading-none tracking-tight" style={display}>Debates</h1>
        <p className="mt-3 text-sm text-zinc-300">Pick a side, make your case, and reply to people who are wrong.</p>

        <section id="start" className="mt-10 scroll-mt-6">
          <h2 className={head} style={display}>Start a debate</h2>
          <NewDebateForm />
        </section>

        <section className="mt-10">
          <h2 className={head} style={display}>Pick a side</h2>
          <ol>
            {debates.map((d) => {
              const total = d.votesA + d.votesB;
              const pa = total ? Math.round((d.votesA / total) * 100) : 50;
              return (
<HideIfBlocked key={d.id} userId={d.createdBy}>
                <li className="border-b border-zinc-800">
                  <Link href={`/debates/${d.id}`} className="group block py-4 transition hover:bg-zinc-900">
                    <div className="text-xl font-medium leading-tight group-hover:text-accent">{d.question}</div>
                    <div className="mt-2 flex items-baseline justify-between gap-4 text-sm text-zinc-300">
                      <span className="truncate">{d.sideA} <span className="text-zinc-100" style={display}>{total ? `${pa}%` : ""}</span></span>
                      <span className="truncate text-right"><span className="text-zinc-100" style={display}>{total ? `${100 - pa}%` : ""}</span> {d.sideB}</span>
                    </div>
                    <div className="mt-2 flex h-1 bg-zinc-800" aria-hidden>
                      <div className="bg-accent" style={{ width: `${pa}%`, opacity: total ? 1 : 0.25 }} />
                      <div className="flex-1 bg-zinc-500" style={{ opacity: total ? 1 : 0.25 }} />
                    </div>
                    <div className="mt-2 flex gap-4 text-[11px] uppercase tracking-[0.12em] text-zinc-400">
                      <span>{total} vote{total === 1 ? "" : "s"}</span>
                      <span>{d.comments} comment{d.comments === 1 ? "" : "s"}</span>
                      {d.username && <span>@{d.username}</span>}
                    </div>
                  </Link>
                </li>
                </HideIfBlocked>
              );
            })}
          </ol>
          {debates.length === 0 && <p className="py-5 text-sm text-zinc-400">No debates yet. Yours can be the first.</p>}
        </section>

        <section id="headlines" className="mt-12 scroll-mt-6">
          <h2 className={head} style={display}>Talking points</h2>
          <ol>
            {headlines.map((h) => (
              <li key={h.id} className="border-b border-zinc-800">
                <Link href={`/debates/h-${h.id}`} className="group block py-3 transition hover:bg-zinc-900">
                  <span className="block text-base font-medium leading-snug group-hover:text-accent">{h.title}</span>
                  <span className="mt-1 flex gap-4 text-[11px] uppercase tracking-[0.12em] text-zinc-400">
                    <span>{h.league}</span><span>{day(h.published)}</span>
                    <span>{h.comments > 0 ? `${h.comments} comment${h.comments === 1 ? "" : "s"}` : "Discuss"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          {headlines.length === 0 && <p className="py-5 text-sm text-zinc-400">Headlines arrive with the next morning update.</p>}
        </section>
      </div>
    </main>
  );
}
