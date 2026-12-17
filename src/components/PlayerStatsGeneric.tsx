"use client";
import { useEffect, useState } from "react";
import { teamAbbr } from "@/lib/team-abbr";

type Cat = {
  name: string;
  labels: string[];
  seasons: { season: string; team: string; stats: (string | number)[] }[];
  totals: (string | number)[];
};

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;

// Career stats table. Wide tables (the NBA has around twenty columns) scroll inside their own
// frame: the column headers and the Season column stay pinned, and the frame is never taller
// than the screen, so the sideways scrollbar is always within reach.
// Team names are never cut short: below laptop width the Team column shows the short code ("CLE"),
// or the full name on two lines when there is no code (soccer clubs); the full names are listed
// above the table either way.
export default function PlayerStatsGeneric({ endpoint, query }: { endpoint: string; query: string }) {
  const [cats, setCats] = useState<Cat[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const j = await fetch(`${endpoint}?${query}`).then((r) => r.json());
        if (j?.error || !j?.categories?.length) { setFailed(true); return; }
        setCats(j.categories);
      } catch { setFailed(true); }
    })();
  }, [endpoint, query]);

  if (failed) return null;
  if (!cats) return <p className="mt-10 text-xs uppercase tracking-[0.15em] text-zinc-400">Loading career stats…</p>;

  const cat = cats[Math.min(active, cats.length - 1)];
  const teams = [...new Set(cat.seasons.map((s) => s.team).filter(Boolean))];
  const cell = "whitespace-nowrap px-2.5 py-1.5 text-right tabular-nums";
  const pinned = "sticky left-0 z-10 whitespace-nowrap px-2.5 py-1.5 text-left";

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-zinc-700 pb-2">
        <h2 className="text-2xl leading-none text-zinc-100" style={display}>Career stats</h2>
        {cats.length > 1 && (
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs uppercase tracking-[0.15em]">
            {cats.map((c, i) => (
              <button key={c.name} type="button" onClick={() => setActive(i)}
                className={`pb-0.5 transition hover:text-accent ${active === i ? "border-b border-accent text-accent" : "text-zinc-100"}`}>
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>
      {teams.length > 0 && <p className="mt-3 text-sm text-zinc-300"><span className="text-zinc-400">Teams:</span> {teams.join(", ")}</p>}

      <div className="mt-3 max-h-[70vh] overflow-auto border-y border-zinc-800 lg:-mx-28 xl:-mx-48 xl:max-h-none">
        <table className="w-full border-separate border-spacing-0 text-[13px]">
          <thead>
            <tr className="text-[11px] uppercase tracking-[0.08em] text-zinc-300">
              <th className={`${pinned} top-0 z-20 border-b border-zinc-700 bg-zinc-950 font-semibold`}>Season</th>
              <th className="sticky top-0 whitespace-nowrap border-b border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-left font-semibold">Team</th>
              {cat.labels.map((l, li) => (
                <th key={`${l}-${li}`} className={`${cell} sticky top-0 border-b border-zinc-700 bg-zinc-950 font-semibold`}>{l}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cat.seasons.map((s, i) => (
              <tr key={`${s.season}-${i}`} className="group">
                <td className={`${pinned} border-b border-zinc-800 bg-zinc-950 text-zinc-100 group-hover:bg-zinc-900`}>{s.season}</td>
                <td className="border-b border-zinc-800 px-2.5 py-1.5 text-zinc-300 group-hover:bg-zinc-900">
                  <span className="hidden whitespace-nowrap lg:inline">{s.team}</span>
                  {teamAbbr(s.team)
                    ? <span className="whitespace-nowrap lg:hidden" title={s.team}>{teamAbbr(s.team)}</span>
                    : <span className="block w-28 leading-snug lg:hidden">{s.team}</span>}
                </td>
                {s.stats.map((v, k) => (
                  <td key={k} className={`${cell} border-b border-zinc-800 text-zinc-100 group-hover:bg-zinc-900`}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
          {cat.totals.length > 0 && (
            <tfoot>
              <tr className="font-semibold text-accent">
                <td className={`${pinned} bottom-0 z-20 border-t border-zinc-700 bg-zinc-950`}>Career</td>
                <td className="sticky bottom-0 border-t border-zinc-700 bg-zinc-950 px-2.5 py-1.5" />
                {cat.totals.map((v, k) => (
                  <td key={k} className={`${cell} sticky bottom-0 border-t border-zinc-700 bg-zinc-950`}>{v}</td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </section>
  );
}
