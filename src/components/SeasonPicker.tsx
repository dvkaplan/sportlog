"use client";
import { useRouter } from "next/navigation";

export default function SeasonPicker({ league, seasons, current }: { league: string; seasons: string[]; current: string }) {
  const router = useRouter();
  return (
    <select
      value={current}
      onChange={(e) => router.push(`/seasons/${league}/${e.target.value}`)}
      className="border-0 border-b border-zinc-600 bg-zinc-950 py-1.5 pr-2 text-sm text-zinc-100 outline-none focus:border-accent"
    >
      {[...seasons].reverse().map((s) => (
        <option key={s} value={s}>{s} season</option>
      ))}
    </select>
  );
}