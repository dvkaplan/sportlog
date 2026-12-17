"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useBlocked } from "@/lib/safety";

type ListRow = { id: string; user_id: string; title: string; description: string | null; sport_slug: string | null; created_at: string };
type Sort = "liked" | "new";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;

export default function ListsPage() {
  const [lists, setLists] = useState<ListRow[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [likes, setLikes] = useState<Record<string, number>>({});
  const [sort, setSort] = useState<Sort>("liked");
  const [loaded, setLoaded] = useState(false);
  const { blocked } = useBlocked(); // lists from people you blocked are hidden

  useEffect(() => {
    (async () => {
      const { data: rows } = await supabase.from("lists").select("*").eq("is_public", true).order("created_at", { ascending: false }).limit(100);
      setLists(rows ?? []);
      const ids = Array.from(new Set((rows ?? []).map((r) => r.user_id)));
      if (ids.length > 0) {
        const { data: profs } = await supabase.from("profiles").select("id, username").in("id", ids);
        const map: Record<string, string> = {};
        (profs ?? []).forEach((p) => { if (p.username) map[p.id] = p.username; });
        setNames(map);
      }
      const listIds = (rows ?? []).map((r) => String(r.id));
      if (listIds.length > 0) {
        const { data: ls } = await supabase.from("list_likes").select("list_id").in("list_id", listIds).limit(10000);
        const c: Record<string, number> = {};
        (ls ?? []).forEach((l) => (c[l.list_id] = (c[l.list_id] ?? 0) + 1));
        setLikes(c);
      }
      setLoaded(true);
    })();
  }, []);

  const shown = lists.filter((l) => !blocked.has(l.user_id)).sort((a, b) => sort === "new"
    ? b.created_at.localeCompare(a.created_at)
    : (likes[String(b.id)] ?? 0) - (likes[String(a.id)] ?? 0) || b.created_at.localeCompare(a.created_at));
  const tabCls = (on: boolean) => `pb-0.5 transition hover:text-accent ${on ? "border-b border-accent text-accent" : "text-zinc-100"}`;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-5xl leading-none tracking-tight" style={display}>Lists</h1>
          <Link href="/lists/new" className="border border-accent bg-accent px-5 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-950 transition hover:bg-transparent hover:text-accent">New list</Link>
        </div>
        <p className="mt-3 text-sm text-zinc-300">Ranked takes from the community. Games, fights, players, teams, anything.</p>

        <nav className="mt-8 flex gap-6 border-b border-zinc-700 pb-3 text-xs uppercase tracking-[0.15em]">
          <button type="button" onClick={() => setSort("liked")} className={tabCls(sort === "liked")}>Most liked</button>
          <button type="button" onClick={() => setSort("new")} className={tabCls(sort === "new")}>Newest</button>
        </nav>

        <ol>
          {shown.map((l) => {
            const n = likes[String(l.id)] ?? 0;
            return (
              <li key={l.id} className="border-b border-zinc-800">
                <Link href={`/lists/${l.id}`} className="group flex items-center gap-5 py-4 transition hover:bg-zinc-900">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-lg font-medium leading-tight group-hover:text-accent">{l.title}</div>
                    {l.description && <div className="mt-1 truncate text-sm text-zinc-300">{l.description}</div>}
                    <div className="mt-1 flex gap-4 text-[11px] uppercase tracking-[0.12em] text-zinc-400">
                      <span>{names[l.user_id] ? `@${names[l.user_id]}` : "A fan"}</span>
                      <span>{new Date(l.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-3xl leading-none text-zinc-100" style={display}>{n}</div>
                    <div className="mt-1 text-[10px] uppercase tracking-[0.15em] text-zinc-400">like{n === 1 ? "" : "s"}</div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
        {loaded && lists.length === 0 && <p className="py-6 text-sm text-zinc-400">No lists yet. Be the first.</p>}
      </div>
    </main>
  );
}
