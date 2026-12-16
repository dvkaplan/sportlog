"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { getEra, getSport } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import BackLink from "@/components/BackLink";
import { FanLists, display, label, meta } from "@/components/editorial";

type ListHit = { list_id: string; position: number; title: string };

export default function EraPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const era = getEra(slug);
  const [hits, setHits] = useState<ListHit[]>([]);

  useEffect(() => {
    if (!era) return;
    (async () => {
      const { data } = await supabase
        .from("list_items")
        .select("list_id, position, label, lists!inner(id, title, is_public)")
        .eq("lists.is_public", true)
        .ilike("label", `%${era.name}%`);
      const rows =
        (data ?? []).map((r) => {
          const l = r.lists as unknown as { id: string; title: string };
          return { list_id: l.id, position: r.position, title: l.title };
        }) ?? [];
      setHits(rows);
    })();
  }, [era]);

  if (!era) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Era not found.</main>;
  const sport = getSport(era.sportSlug);
  const avg = hits.length > 0 ? hits.reduce((s, h) => s + h.position, 0) / hits.length : null;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <BackLink />
        <header className="mt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-zinc-700 pb-3">
            <span className={label}>{["Era", sport?.name].filter(Boolean).join(", ")}</span>
            <span className={meta}>{era.years}</span>
          </div>
          <h1 className="mt-5 text-4xl leading-tight tracking-tight sm:text-5xl" style={display}>{era.name}</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-zinc-200">{era.blurb}</p>
        </header>

        {hits.length > 0 && (
          <p className="mt-10 flex flex-wrap items-baseline gap-x-8 gap-y-3 border-y border-zinc-700 py-5">
            <span className={label}>Fan verdict</span>
            <span><span className="text-3xl leading-none text-zinc-100" style={display}>{hits.length}</span> <span className={meta}>fan list{hits.length === 1 ? "" : "s"}</span></span>
            <span><span className="text-3xl leading-none text-accent" style={display}>{avg?.toFixed(1)}</span> <span className={meta}>average position</span></span>
          </p>
        )}
        <FanLists title="Fan lists ranking this era" hits={hits}
          empty={<>No fan lists rank this era yet. <Link href="/lists/new" className="text-accent hover:underline">Make a list</Link> and include &quot;{era.name}&quot; as an entry.</>} />
      </div>
    </main>
  );
}
