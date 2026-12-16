"use client";

const selectCls = "cursor-pointer appearance-none bg-transparent text-xs uppercase tracking-[0.15em] text-accent focus:outline-none [&>option]:bg-zinc-900 [&>option]:text-zinc-100";

// The small underlined dropdown used in section headers ("This week", "NBA"…).
export default function Picker<T extends string | number>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: string) => void }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 border-b border-accent/50 pb-0.5">
      <select value={value} onChange={(e) => onChange(e.target.value)} className={selectCls}>
        {options.map(([v, label]) => <option key={String(v)} value={v}>{label}</option>)}
      </select>
      <span aria-hidden className="text-[8px] text-accent">▼</span>
    </span>
  );
}
