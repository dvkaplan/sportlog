"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { PopularGame, Kind } from "@/lib/popular";
import Picker from "@/components/Picker";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
const PERIODS: [number, string][] = [[7, "This week"], [30, "This month"], [365, "This year"]];
const KINDS: [Kind, string][] = [["games", "Games"], ["players", "Players"], ["coaches", "Coaches"], ["fighters", "Fighters"], ["teams", "Teams"]];
export default function TrendingFeed({ initial, initialDays = 30 }: { initial: PopularGame[]; initialDays?: number }) {
  const [days, setDays] = useState(initialDays);
  const [kind, setKind] = useState<Kind>("games");
  const [items, setItems] = useState(initial);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (kind === "games" && days === initialDays) { setItems(initial); return; }
    let live = true;
    setLoading(true);
    fetch(`/api/trending?kind=${kind}&days=${days}`).then((r) => r.json()).then((j) => { if (live) setItems(j.games ?? []); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [kind, days, initial, initialDays]);

  return (
    <section>
      <div className="flex items-baseline justify-between border-b border-zinc-700 pb-2">
        <div className="flex items-baseline gap-4">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">Trending</h2>
          <Picker value={kind} options={KINDS} onChange={(v) => setKind(v as Kind)} />
          <Picker value={days} options={PERIODS} onChange={(v) => setDays(Number(v))} />
        </div>
        <Link href="/recent" className="hidden text-xs uppercase tracking-[0.15em] text-zinc-300 hover:text-accent sm:block">All recent games</Link>
      </div>
      <ol className={loading ? "opacity-50 transition" : "transition"}>
        {items.map((g, i) => (
          <li key={g.id} className="border-b border-zinc-800">
            <Link href={g.href ?? `/game/${g.id}`} className="group flex items-center gap-5 py-4 transition hover:bg-zinc-900 in-app:gap-4 in-app:py-3 sm:gap-7">
              <span className="w-8 shrink-0 text-right text-2xl text-zinc-100" style={display}>{String(i + 1).padStart(2, "0")}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-lg font-medium leading-tight group-hover:text-accent">{g.title}</div>
                <div className="mt-1 flex flex-wrap gap-x-4 text-xs uppercase tracking-[0.12em] text-zinc-300">
                  {[g.league, g.date, g.score].filter(Boolean).map((part, k) => <span key={k}>{part}</span>)}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-3xl leading-none text-zinc-100" style={display}>{g.avg ? g.avg.toFixed(1) : ""}</div>
                <div className="mt-1 text-[10px] uppercase tracking-[0.15em] text-zinc-400">
                  {g.ratings ? `${g.ratings} rating${g.ratings === 1 ? "" : "s"}` : "unrated"}
                </div>
              </div>
            </Link>
          </li>
        ))}
        {!loading && items.length === 0 && <li className="py-8 text-sm text-zinc-400">Nothing rated in this window yet. Be the first.</li>}
      </ol>
    </section>
  );
}