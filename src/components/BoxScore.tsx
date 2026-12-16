"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

type Row = { name: string; playerId: string | null; cells: (string | number)[] };
type Group = { title: string; columns: string[]; rows: Row[] };
type Box = { teamStats: { label: string; away: string | number; home: string | number }[]; groups: Group[] };

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;

export default function BoxScore({ id, espn, awayName, homeName }: { id: string; espn?: string | null; awayName: string; homeName: string }) {
  const [box, setBox] = useState<Box | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`/api/sportsdb?mode=boxscore&id=${encodeURIComponent(id)}${espn ? `&espn=${espn}` : ""}`);
        if (!r.ok) { setFailed(true); return; }
        const d = (await r.json()) as Box;
        if (!d || (!d.groups?.length && !d.teamStats?.length)) { setFailed(true); return; }
        setBox(d);
      } catch { setFailed(true); }
    })();
  }, [id, espn]);

  if (failed) return <p className="mt-10 text-xs text-zinc-500">No detailed box score is available for this game.</p>;
  if (!box) return <p className="mt-10 text-xs uppercase tracking-[0.15em] text-zinc-400">Loading box score…</p>;

  // Older stored box scores title each table "Chicago CHI". Show the full team name when it is clear which team that is.
  const teamTitle = (title: string) => {
    const m = title.match(/^(.+) [A-Z]{2,4}$/);
    if (!m) return title;
    const hits = [awayName, homeName].filter((n) => n.toLowerCase().startsWith(m[1].toLowerCase()));
    return hits.length === 1 ? hits[0] : title;
  };
  const pinned = "sticky left-0 z-10 bg-zinc-950";
  return (
    <>
      {box.teamStats.length > 0 && (
        <section className="mt-10">
          <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-4 border-b border-zinc-700 pb-2">
            <span className="truncate text-lg leading-none text-zinc-100" style={display}>{awayName}</span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-100">Team stats</span>
            <span className="truncate text-right text-lg leading-none text-zinc-100" style={display}>{homeName}</span>
          </div>
          {box.teamStats.map((s, i) => (
            <div key={`${s.label}-${i}`} className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-4 border-b border-zinc-800 py-2 text-sm">
              <span className="tabular-nums text-zinc-100">{s.away}</span>
              <span className="text-[11px] uppercase tracking-[0.12em] text-zinc-400">{s.label}</span>
              <span className="text-right tabular-nums text-zinc-100">{s.home}</span>
            </div>
          ))}
        </section>
      )}

      {box.groups.map((g) => (
        <section key={g.title} className="mt-10">
          <h2 className="border-b border-zinc-700 pb-2 text-2xl leading-none text-zinc-100" style={display}>{teamTitle(g.title)}</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-[13px]">
              <thead>
                <tr className="text-[11px] uppercase tracking-[0.08em] text-zinc-300">
                  <th className={`${pinned} border-b border-zinc-800 py-1.5 pr-3 text-left font-semibold`}>Player</th>
                  {g.columns.map((c, k) => <th key={`${c}-${k}`} className="whitespace-nowrap border-b border-zinc-800 px-2 py-1.5 text-right font-semibold">{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {g.rows.map((r, i) => (
                  <tr key={i} className="group">
                    <td className={`${pinned} max-w-[11rem] truncate whitespace-nowrap border-b border-zinc-800 py-1.5 pr-3 group-hover:bg-zinc-900`}>
                      {r.playerId
                        ? <Link href={`/player/${r.playerId}`} className="text-zinc-100 transition hover:text-accent">{r.name}</Link>
                        : <span className="text-zinc-400" title="No player page available">{r.name}</span>}
                    </td>
                    {r.cells.map((c, j) => <td key={j} className="whitespace-nowrap border-b border-zinc-800 px-2 py-1.5 text-right tabular-nums text-zinc-100 group-hover:bg-zinc-900">{c}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}
