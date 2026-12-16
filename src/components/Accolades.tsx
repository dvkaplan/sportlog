"use client";
import { useEffect, useState } from "react";

type Data = { source: string; championships: string[]; awards: string[]; other: string[] };

export default function Accolades({ name, sport }: { name: string; sport: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const j = await fetch(`/api/accolades?name=${encodeURIComponent(name)}&sport=${sport}`).then((r) => r.json());
        if (j?.error) { setGone(true); return; }
        setData(j);
      } catch { setGone(true); }
    })();
  }, [name, sport]);
  if (gone || !data) return null;
  // Wikipedia text sometimes carries long dashes; show plain punctuation instead.
  const tidy = (t: string) => t.replace(/\s*\u2014\s*/g, ", ");
  const Group = ({ title, items }: { title: string; items: string[] }) =>
    items.length === 0 ? null : (
      <div>
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-100">{title}</h3>
        <ul className="mt-2">
          {items.map((it, i) => (
            <li key={i} className="border-b border-zinc-800 py-1.5 text-sm text-zinc-200">{tidy(it)}</li>
          ))}
        </ul>
      </div>
    );
  return (
    <section className="mt-10">
      <h2 className="border-b border-zinc-700 pb-2 text-2xl leading-none text-zinc-100" style={{ fontFamily: "var(--font-display), Georgia, serif" }}>Accolades</h2>
      <div className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        <Group title="Championships" items={data.championships} />
        <Group title="Awards & honors" items={data.awards} />
        <Group title="Career highlights" items={data.other} />
      </div>
      <p className="mt-4 text-xs text-zinc-500">
        Via <a href={`https://en.wikipedia.org/wiki/${encodeURIComponent(data.source)}`} target="_blank" rel="noreferrer" className="underline hover:text-zinc-300">Wikipedia</a>, CC BY-SA
      </p>
    </section>
  );
}
