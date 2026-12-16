"use client";
import { useState } from "react";
import Link from "next/link";
import teamsData from "@/lib/teams.json";
import FollowButton from "@/components/FollowButton";
import { ALL_FIGHTERS } from "@/lib/all-fighters";
import { RuledLink, display, meta } from "@/components/editorial";

type Team = { idTeam: string; strTeam: string; strLeague: string | null; strBadge: string | null };

export default function LeaguesPage() {
  const teams = teamsData as Team[];
  const byLeague: Record<string, Team[]> = {};
  for (const t of teams) {
    const key = t.strLeague ?? "Other";
    (byLeague[key] ??= []).push(t);
  }
  const leagues = Object.entries(byLeague).sort((a, b) => b[1].length - a[1].length);
  const [open, setOpen] = useState<string | null>(null);
  const combat: [string, { slug: string; name: string }[]][] = [
    // Legends from the hand-written list plus everyone who fought in the UFC in the last two years. Older fighters are found through search.
    ["UFC", ALL_FIGHTERS.filter((f) => f.sport === "mma" && (!f.ufcOnly || f.era === "Active")).sort((a, b) => a.name.localeCompare(b.name)).map((f) => ({ slug: f.slug, name: f.name }))],
    ["Boxing", ALL_FIGHTERS.filter((f) => f.sport === "boxing").map((f) => ({ slug: f.slug, name: f.name }))],
  ];

  const row = (name: string, count: string, body: React.ReactNode) => (
    <div key={name} className="border-b border-zinc-800">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
        <button onClick={() => setOpen(open === name ? null : name)} aria-expanded={open === name} className="group flex min-w-0 flex-1 flex-wrap items-baseline gap-x-4 gap-y-1 text-left">
          <span className={`text-2xl leading-tight transition group-hover:text-accent ${open === name ? "text-accent" : "text-zinc-100"}`} style={display}>{name}</span>
          <span className={meta}>{count}</span>
          <span className="text-[11px] uppercase tracking-[0.15em] text-zinc-300 group-hover:text-accent">{open === name ? "Close" : "Open"}</span>
        </button>
        <FollowButton entityType="league" entityId={name} entityName={name} quiet />
      </div>
      {open === name && <div className="pb-6">{body}</div>}
    </div>
  );

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <header className="border-b border-zinc-700 pb-6">
          <h1 className="text-5xl leading-none tracking-tight sm:text-6xl" style={display}>Leagues</h1>
          <p className="mt-3 text-sm text-zinc-300">Every team and fighter, by league. Follow a league to see it in your feed.</p>
        </header>
        {combat.map(([name, fs]) => row(name, `${fs.length} fighters`, (
          <div className="columns-2 gap-x-8 sm:columns-3">
            {fs.map((f) => (
              <Link key={f.slug} href={`/fighter/${f.slug}`} className="block truncate border-b border-zinc-800 py-2 text-sm text-zinc-100 transition hover:text-accent">{f.name}</Link>
            ))}
          </div>
        )))}
        {leagues.map(([name, ts]) => row(name, `${ts.length} teams`, (
          <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {[...ts].sort((a, b) => a.strTeam.localeCompare(b.strTeam)).map((t) => (
              <RuledLink key={t.idTeam} href={`/team/${t.idTeam}`} title={t.strTeam} img={t.strBadge ?? null} contain />
            ))}
          </div>
        )))}
      </div>
    </main>
  );
}
