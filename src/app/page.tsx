import Link from "next/link";
import leaguesData from "@/lib/leagues.json";
import { getPopularGames } from "@/lib/popular";
import eplIdx from "@/lib/seasons/epl/index.json";
import laligaIdx from "@/lib/seasons/laliga/index.json";
import serieaIdx from "@/lib/seasons/seriea/index.json";
import bundesligaIdx from "@/lib/seasons/bundesliga/index.json";
import ligue1Idx from "@/lib/seasons/ligue1/index.json";
import TrendingFeed from "@/components/TrendingFeed";
import ActivityFeed from "@/components/ActivityFeed";
import PopularLists from "@/components/PopularLists";
import HideIfBlocked from "@/components/HideIfBlocked";
import GoatBoard from "@/components/GoatBoard";
import DebateVote from "@/components/DebateVote";
import { getActivity, getDebates, getHeadlines, getPopularLists } from "@/lib/community";
import { getGoats, GOAT_SPORTS } from "@/lib/goats";

export const revalidate = 120; // rebuild the page at most every two minutes so new ratings and debates show up

type LeagueMeta = { name: string; badge: string | null; logo: string | null };
const L = leaguesData as Record<string, LeagueMeta>;
const latest = (idx: string[]) => idx[idx.length - 1] ?? "";
const NAV: { key: string; label: string; sub: string; href: string }[] = [
  { key: "nfl", label: "NFL", sub: "Every game since 1966", href: "/sport/football" },
  { key: "nba", label: "NBA", sub: "Every game since 1946", href: "/sport/basketball" },
  { key: "mlb", label: "MLB", sub: "Every game since 1901", href: "/sport/baseball" },
  { key: "nhl", label: "NHL", sub: "Every game since 1917", href: "/sport/hockey" },
  { key: "epl", label: "Premier League", sub: "Since 1993", href: `/seasons/epl/${latest(eplIdx)}` },
  { key: "laliga", label: "La Liga", sub: "Since 1993", href: `/seasons/laliga/${latest(laligaIdx)}` },
  { key: "seriea", label: "Serie A", sub: "Since 1993", href: `/seasons/seriea/${latest(serieaIdx)}` },
  { key: "bundesliga", label: "Bundesliga", sub: "Since 1993", href: `/seasons/bundesliga/${latest(bundesligaIdx)}` },
  { key: "ligue1", label: "Ligue 1", sub: "Since 1993", href: `/seasons/ligue1/${latest(ligue1Idx)}` },
  { key: "ufc", label: "UFC", sub: "13,000+ fights", href: "/sport/mma" },
];
const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;

export default async function Home() {
  const [feed, everyone, lists, goats, debates, headlines] = await Promise.all([
    getPopularGames(10, 30), getActivity(null, 8), getPopularLists(7, 5), getGoats(10), getDebates(4), getHeadlines(6),
  ]);
  const featured = debates[0];
  const sectionHead = "flex items-baseline justify-between border-b border-zinc-700 pb-2";
  const sectionTitle = "text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100";
  const more = "text-xs uppercase tracking-[0.15em] text-zinc-300 hover:text-accent";

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-6xl px-6 pb-24 pt-14 in-app:px-5 in-app:pt-5">
        {/* The app's top bar already carries the logo, so the big one is for the website only. */}
        <header className="border-b border-zinc-700 pb-8 in-app:hidden">
          <h1 className="text-6xl leading-none tracking-tight sm:text-7xl" style={display}>
            Sport<span className="text-accent">log</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm uppercase tracking-[0.2em] text-zinc-300">
            Rate, review, and rank every game ever played
          </p>
        </header>

        <div className="mt-10 grid gap-14 in-app:mt-0 in-app:gap-10 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0 space-y-14 in-app:space-y-10">
            <TrendingFeed initial={feed} initialDays={30} />

            <ActivityFeed everyone={everyone} />

            <section>
              <div className={sectionHead}>
                <h2 className={sectionTitle}>Debates</h2>
                <div className="flex gap-5">
                  <Link href="/debates#start" className={more}>Start one</Link>
                  <Link href="/debates" className={more}>All debates</Link>
                </div>
              </div>
              {featured ? (
                <>
                  <HideIfBlocked userId={featured.createdBy}>
                  <div className="border-b border-zinc-800 py-6">
                    <Link href={`/debates/${featured.id}`} className="block text-3xl leading-tight tracking-tight transition hover:text-accent sm:text-4xl" style={display}>{featured.question}</Link>
                    <div className="mt-5"><DebateVote id={featured.id} sideA={featured.sideA} sideB={featured.sideB} votesA={featured.votesA} votesB={featured.votesB} /></div>
                    <Link href={`/debates/${featured.id}`} className="mt-3 inline-block text-xs uppercase tracking-[0.15em] text-zinc-300 hover:text-accent">
                      {featured.comments > 0 ? `${featured.comments} comment${featured.comments === 1 ? "" : "s"}` : "Be the first to comment"}
                    </Link>
                  </div>
                  </HideIfBlocked>
                  <ol>
                    {debates.slice(1).map((d) => (
                      <HideIfBlocked key={d.id} userId={d.createdBy}>
                      <li className="border-b border-zinc-800">
                        <Link href={`/debates/${d.id}`} className="group flex items-center gap-5 py-4 transition hover:bg-zinc-900">
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-lg font-medium leading-tight group-hover:text-accent">{d.question}</div>
                            <div className="mt-1 truncate text-[11px] uppercase tracking-[0.12em] text-zinc-400">{d.sideA} or {d.sideB}</div>
                          </div>
                          <div className="shrink-0 text-right text-[10px] uppercase tracking-[0.15em] text-zinc-400">
                            <div><span className="text-xl leading-none text-zinc-100" style={display}>{d.votesA + d.votesB}</span> votes</div>
                            <div className="mt-1">{d.comments} comment{d.comments === 1 ? "" : "s"}</div>
                          </div>
                        </Link>
                      </li>
                      </HideIfBlocked>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="border-b border-zinc-800 py-6 text-sm text-zinc-300">
                  No debates yet. <Link href="/debates#start" className="text-accent hover:underline">Start the first one</Link>: ask a question, name the two sides, and let people vote.
                </p>
              )}
            </section>

            <PopularLists initial={lists} initialDays={7} />
          </div>

          <aside className="space-y-12">
            <section>
              <h2 className="border-b border-zinc-700 pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">Browse by league</h2>
              <ul>
                {NAV.map((n) => {
                  const badge = L[n.key]?.badge ?? L[n.key]?.logo ?? null;
                  return (
                    <li key={n.key} className="border-b border-zinc-800">
                      <Link href={n.href} className="group flex items-center gap-4 py-3 transition hover:bg-zinc-900">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center">
                          {badge ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={badge} alt="" className="max-h-9 max-w-9 object-contain" />
                          ) : (
                            <span className="text-sm font-semibold text-zinc-300" style={display}>{n.label.slice(0, 3).toUpperCase()}</span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-medium leading-tight group-hover:text-accent">{n.label}</span>
                          <span className="block text-[11px] uppercase tracking-[0.12em] text-zinc-300">{n.sub}</span>
                        </span>
                        <span className="text-zinc-100 transition group-hover:text-accent">→</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>

            <GoatBoard boards={goats} sports={GOAT_SPORTS} />

            <section>
              <div className={sectionHead}>
                <h2 className={sectionTitle}>Talking points</h2>
                <Link href="/debates#headlines" className={more}>More</Link>
              </div>
              <ol>
                {headlines.map((h) => (
                  <li key={h.id} className="border-b border-zinc-800">
                    <Link href={`/debates/h-${h.id}`} className="group block py-3 transition hover:bg-zinc-900">
                      <span className="block text-base font-medium leading-snug group-hover:text-accent">{h.title}</span>
                      <span className="mt-1 flex gap-4 text-[10px] uppercase tracking-[0.12em] text-zinc-400">
                        <span>{h.league}</span>
                        <span>{h.comments > 0 ? `${h.comments} comment${h.comments === 1 ? "" : "s"}` : "Discuss"}</span>
                      </span>
                    </Link>
                  </li>
                ))}
                {headlines.length === 0 && <li className="py-5 text-sm text-zinc-400">Headlines arrive with the next morning update.</li>}
              </ol>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
