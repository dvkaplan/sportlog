"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { PopularList } from "@/lib/community";
import Picker from "@/components/Picker";
import { useBlocked } from "@/lib/safety";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
const PERIODS: [number, string][] = [[7, "This week"], [30, "This month"], [365, "This year"]];

export default function PopularLists({ initial, initialDays = 7 }: { initial: PopularList[]; initialDays?: number }) {
  const [days, setDays] = useState(initialDays);
  const [all, setLists] = useState(initial);
  const { blocked } = useBlocked();
  const lists = all.filter((l) => !blocked.has(l.userId)); // lists from people you blocked are hidden
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (days === initialDays) { setLists(initial); return; }
    let live = true;
    setLoading(true);
    fetch(`/api/popular-lists?days=${days}`).then((r) => r.json()).then((j) => { if (live) setLists(j.lists ?? []); }).catch(() => {}).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [days, initial, initialDays]);

  return (
    <section>
      <div className="flex items-baseline justify-between border-b border-zinc-700 pb-2">
        <div className="flex items-baseline gap-4">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">Popular lists</h2>
          <Picker value={days} options={PERIODS} onChange={(v) => setDays(Number(v))} />
        </div>
        <Link href="/lists" className="text-xs uppercase tracking-[0.15em] text-zinc-300 hover:text-accent">All lists</Link>
      </div>
      <ol className={loading ? "opacity-50 transition" : "transition"}>
        {lists.map((l) => (
          <li key={l.id} className="border-b border-zinc-800">
            <Link href={`/lists/${l.id}`} className="group flex items-center gap-5 py-4 transition hover:bg-zinc-900">
              <div className="min-w-0 flex-1">
                <div className="truncate text-lg font-medium leading-tight group-hover:text-accent">{l.title}</div>
                {l.preview.length > 0 && (
                  <div className="mt-1 flex gap-x-5 overflow-hidden whitespace-nowrap text-sm text-zinc-300">
                    {l.preview.map((p, i) => <span key={i} className={i === l.preview.length - 1 ? "truncate" : "shrink-0"}><span className="text-zinc-500">{i + 1}</span> {p}</span>)}
                  </div>
                )}
                <div className="mt-1 text-[11px] uppercase tracking-[0.12em] text-zinc-400">{l.username ? `@${l.username}` : "A fan"}</div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-3xl leading-none text-zinc-100" style={display}>{l.likes}</div>
                <div className="mt-1 text-[10px] uppercase tracking-[0.15em] text-zinc-400">like{l.likes === 1 ? "" : "s"}</div>
              </div>
            </Link>
          </li>
        ))}
        {!loading && lists.length === 0 && (
          <li className="py-6 text-sm text-zinc-400">No lists in this window yet. <Link href="/lists/new" className="text-accent hover:underline">Make the first one</Link>.</li>
        )}
      </ol>
    </section>
  );
}
