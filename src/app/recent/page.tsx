import Link from "next/link";
import { getPopularGames } from "@/lib/popular";

export const revalidate = 300;

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
const TABS: { key: string; label: string; only?: string[]; match?: string }[] = [
  { key: "all", label: "All" },
  { key: "nfl", label: "NFL", only: ["nfl"] },
  { key: "nba", label: "NBA", only: ["nba"] },
  { key: "mlb", label: "MLB", only: ["mlb"] },
  { key: "nhl", label: "NHL", only: ["nhl"] },
  { key: "soccer", label: "Soccer", only: ["epl", "laliga", "seriea", "bundesliga", "ligue1"] },
  { key: "ufc", label: "UFC", match: "UFC" },
];
const dayLabel = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
};

export default async function RecentPage({ searchParams }: { searchParams: Promise<{ lg?: string }> }) {
  const { lg } = await searchParams;
  const tab = TABS.find((t) => t.key === lg) ?? TABS[0];
  let games = await getPopularGames(600, 7, tab.only);
  if (tab.match) games = games.filter((g) => g.league === tab.match);
  const days = [...new Set(games.map((g) => g.date))].sort().reverse();

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <h1 className="text-5xl leading-none tracking-tight" style={display}>Recent Games</h1>
        <p className="mt-3 text-sm text-zinc-300">Everything played in the last seven days. The most rated games of each day come first.</p>

        <nav className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-b border-zinc-700 pb-3 text-xs uppercase tracking-[0.15em]">
          {TABS.map((t) => (
            <Link key={t.key} href={t.key === "all" ? "/recent" : `/recent?lg=${t.key}`} className={`pb-0.5 transition hover:text-accent ${t.key === tab.key ? "border-b border-accent text-accent" : "text-zinc-100"}`}>{t.label}</Link>
          ))}
        </nav>

        {days.map((day) => (
          <section key={day} className="mt-10">
            <h2 className="border-b border-zinc-700 pb-2 text-2xl leading-none" style={display}>{dayLabel(day)}</h2>
            <ol>
              {games.filter((g) => g.date === day).map((g) => (
                <li key={g.id} className="border-b border-zinc-800">
                  <Link href={g.href ?? `/game/${g.id}`} className="group flex items-center gap-5 py-3 transition hover:bg-zinc-900">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-base font-medium leading-tight group-hover:text-accent">{g.title}</div>
                      <div className="mt-1 flex gap-4 text-[11px] uppercase tracking-[0.12em] text-zinc-300">
                        <span>{g.league}</span>
                        {g.ratings > 0 && <span className="text-accent">{g.avg.toFixed(1)} from {g.ratings} rating{g.ratings === 1 ? "" : "s"}</span>}
                      </div>
                    </div>
                    <span className="shrink-0 text-xl leading-none text-zinc-100" style={display}>{g.score}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))}
        {days.length === 0 && <p className="mt-10 text-sm text-zinc-400">No {tab.key === "all" ? "" : `${tab.label} `}games in the last seven days.</p>}
      </div>
    </main>
  );
}
