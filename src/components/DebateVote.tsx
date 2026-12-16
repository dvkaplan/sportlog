"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/use-user";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;

// The two sides of a debate: tap one to vote (tap the other to switch), with the live split.
export default function DebateVote({ id, sideA, sideB, votesA, votesB, large }: { id: string; sideA: string; sideB: string; votesA: number; votesB: number; large?: boolean }) {
  const router = useRouter();
  const { userId } = useUser();
  const [counts, setCounts] = useState<[number, number]>([votesA, votesB]);
  const [mine, setMine] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    supabase.from("debate_votes").select("side").eq("debate_id", id).eq("user_id", userId).maybeSingle()
      .then(({ data }) => { if (alive && data) setMine(data.side === 2 ? 2 : 1); });
    return () => { alive = false; };
  }, [id, userId]);

  async function vote(side: 1 | 2) {
    if (!userId) { router.push("/auth"); return; }
    if (mine === side) return;
    const before: [number, number] = [...counts] as [number, number], was = mine;
    const next: [number, number] = [...counts] as [number, number];
    if (was) next[was - 1] = Math.max(0, next[was - 1] - 1);
    next[side - 1] += 1;
    setCounts(next); setMine(side);
    const { error } = await supabase.from("debate_votes").upsert({ debate_id: id, user_id: userId, side }, { onConflict: "debate_id,user_id" });
    if (error) { setCounts(before); setMine(was); }
  }

  const total = counts[0] + counts[1];
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const sides: [1 | 2, string, number][] = [[1, sideA, counts[0]], [2, sideB, counts[1]]];
  return (
    <div>
      <div className="grid grid-cols-2 gap-px bg-zinc-800">
        {sides.map(([n, name, c]) => (
          <button key={n} type="button" onClick={() => vote(n)} aria-pressed={mine === n}
            className={`group border-t-2 bg-zinc-950 text-left transition hover:bg-zinc-900 ${large ? "px-5 py-6" : "px-4 py-4"} ${mine === n ? "border-accent" : "border-transparent"}`}>
            <span className={`block leading-tight transition group-hover:text-accent ${large ? "text-3xl" : "text-xl"} ${mine === n ? "text-accent" : "text-zinc-100"}`} style={display}>{name}</span>
            <span className="mt-2 flex items-baseline gap-3 text-[11px] uppercase tracking-[0.15em] text-zinc-300">
              <span className={`${large ? "text-2xl" : "text-lg"} leading-none text-zinc-100`} style={display}>{total ? `${pct(c)}%` : "0%"}</span>
              <span>{mine === n ? "Your pick" : mine ? "Switch" : "Vote"}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex h-1 bg-zinc-800" aria-hidden>
        <div className="bg-accent transition-all" style={{ width: `${total ? pct(counts[0]) : 50}%`, opacity: total ? 1 : 0.25 }} />
        <div className="flex-1 bg-zinc-500 transition-all" style={{ opacity: total ? 1 : 0.25 }} />
      </div>
      <p className="mt-2 text-[11px] uppercase tracking-[0.15em] text-zinc-400">{total} vote{total === 1 ? "" : "s"}</p>
    </div>
  );
}
