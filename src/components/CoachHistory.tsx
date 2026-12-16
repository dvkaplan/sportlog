"use client";
import { useEffect, useState } from "react";
import { SectionTitle } from "@/components/editorial";

type Tbl = { label: string; columns: string[]; rows: string[][] };
type Data = { source: string; career: { years: string; team: string }[]; record: Tbl | null; tables?: Tbl[] };

export default function CoachHistory({ name }: { name: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const j = await fetch(`/api/coach-history?name=${encodeURIComponent(name)}`).then((r) => r.json());
        if (j?.error) { setGone(true); return; }
        setData(j);
      } catch { setGone(true); }
    })();
  }, [name]);
  if (gone || !data) return null;
  const tables = data.tables ?? (data.record ? [data.record] : []);
  if (tables.length === 0) return null;
  // Wikipedia uses a long dash for "nothing here"; show an empty cell, and a comma when it joins two things.
  const clean = (c: string) => { const t = String(c ?? "").trim(); return /^[\u2013\u2014-]$/.test(t) ? "" : t.replace(/\s*\u2014\s*/g, ", "); };
  const pinned = "sticky left-0 z-10 whitespace-nowrap bg-zinc-950 py-1.5 pr-4 text-left";
  return (
    <section className="mt-10">
      {tables.map((tbl, ti) => (
        <div key={ti} className={ti === 0 ? "" : "mt-10"}>
          <SectionTitle className="">Head coaching record{tbl.label && !/record/i.test(tbl.label) ? `: ${tbl.label}` : ""}</SectionTitle>
          <div className="mt-3 max-h-[70vh] overflow-auto border-y border-zinc-800 lg:-mx-28 xl:-mx-48 xl:max-h-none">
            <table className="w-full border-separate border-spacing-0 text-[13px]">
              <thead>
                <tr className="text-[11px] uppercase tracking-[0.08em] text-zinc-300">
                  {tbl.columns.map((c, i) => (
                    <th key={i} className={`sticky top-0 border-b border-zinc-700 bg-zinc-950 font-semibold ${i === 0 ? `${pinned} z-20` : `whitespace-nowrap px-2.5 py-1.5 ${i === 1 ? "text-left" : "text-right"}`}`}>{clean(c)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tbl.rows.map((r, i) => {
                  const total = /total|career/i.test(r[0] ?? "");
                  return (
                    <tr key={i} className={`group ${total ? "font-semibold text-accent" : "text-zinc-100"}`}>
                      {r.map((c, k) => (
                        <td key={k} className={`border-b border-zinc-800 group-hover:bg-zinc-900 ${k === 0 ? pinned : `whitespace-nowrap px-2.5 py-1.5 tabular-nums ${k === 1 ? `text-left ${total ? "" : "text-zinc-300"}` : "text-right"}`}`}>{clean(c)}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      <p className="mt-3 text-xs text-zinc-500">Via <a href={`https://en.wikipedia.org/wiki/${encodeURIComponent(data.source)}`} target="_blank" rel="noreferrer" className="underline hover:text-zinc-300">Wikipedia</a>, CC BY-SA</p>
    </section>
  );
}
