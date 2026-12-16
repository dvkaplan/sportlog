"use client";
import Link from "next/link";
import { useState } from "react";
import type { GoatBoard as Board } from "@/lib/goats";
import Picker from "@/components/Picker";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;

// Top of the GOAT rankings for one sport, with a dropdown to switch sport.
export default function GoatBoard({ boards, sports, initial = "nba" }: { boards: Record<string, Board>; sports: { key: string; label: string; noun: string }[]; initial?: string }) {
  const [sport, setSport] = useState(initial);
  const board = boards[sport];
  return (
    <section>
      <div className="flex items-baseline justify-between border-b border-zinc-700 pb-2">
        <div className="flex items-baseline gap-4">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">GOATs</h2>
          <Picker value={sport} options={sports.map((s) => [s.key, s.label] as [string, string])} onChange={setSport} />
        </div>
        <Link href={`/goats?sport=${sport}`} className="text-xs uppercase tracking-[0.15em] text-zinc-300 hover:text-accent">Full ranking</Link>
      </div>
      <ol>
        {(board?.top ?? []).map((g, i) => (
          <li key={g.id} className="border-b border-zinc-800">
            <Link href={g.href} className="group flex items-center gap-4 py-2.5 transition hover:bg-zinc-900">
              <span className="w-6 shrink-0 text-right text-lg text-zinc-100" style={display}>{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-medium leading-tight group-hover:text-accent">{g.name}</span>
                <span className="block text-[10px] uppercase tracking-[0.12em] text-zinc-400">{g.ratings} rating{g.ratings === 1 ? "" : "s"}</span>
              </span>
              <span className="shrink-0 text-xl leading-none text-zinc-100" style={display}>{g.average.toFixed(1)}</span>
            </Link>
          </li>
        ))}
        {(board?.top ?? []).length === 0 && (
          <li className="py-5 text-sm text-zinc-400">No {sports.find((s) => s.key === sport)?.noun ?? "players"} rated yet. Rate a few and this ranking fills in.</li>
        )}
      </ol>
    </section>
  );
}
