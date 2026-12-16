import Link from "next/link";
import { readFile } from "fs/promises";
import path from "path";
import { getSport, getGamesBySport, getErasBySport } from "@/lib/data";
import { getFightersBySport } from "@/lib/fighters";
import BackLink from "@/components/BackLink";
import { titleInfo, UFC_CHAMPIONS } from "@/lib/champions";
import upcomingData from "@/lib/ufc-upcoming.json";
import leaguesData from "@/lib/leagues.json";
import { getPopularGames, getUpcomingGames, getPopularEntities, getRecentEvents, getPopularFights, type PopularGame } from "@/lib/popular";
import nflIdx from "@/lib/seasons/nfl/index.json";
import nbaIdx from "@/lib/seasons/nba/index.json";
import nhlIdx from "@/lib/seasons/nhl/index.json";
import mlbIdx from "@/lib/seasons/mlb/index.json";
import eplIdx from "@/lib/seasons/epl/index.json";
import laligaIdx from "@/lib/seasons/laliga/index.json";
import serieaIdx from "@/lib/seasons/seriea/index.json";
import bundesligaIdx from "@/lib/seasons/bundesliga/index.json";
import ligue1Idx from "@/lib/seasons/ligue1/index.json";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
type SeasonGame = { hs?: number | null; as?: number | null };
async function latestStarted(lg: string, idx: string[]): Promise<string> {
  for (let i = idx.length - 1; i >= Math.max(0, idx.length - 3); i--) {
    try {
      const games = JSON.parse(await readFile(path.join(process.cwd(), "src", "lib", "seasons", lg, `${idx[i]}.json`), "utf8")) as SeasonGame[];
      if (games.some((g) => g.hs != null && g.as != null)) return idx[i];
    } catch { /* try previous */ }
  }
  return idx[idx.length - 1] ?? "";
}
const LEAGUE_PAGES: Record<string, { lg: string; label: string; idx: string[] }> = {
  football: { lg: "nfl", label: "NFL", idx: nflIdx },
  basketball: { lg: "nba", label: "NBA", idx: nbaIdx },
  baseball: { lg: "mlb", label: "MLB", idx: mlbIdx },
  hockey: { lg: "nhl", label: "NHL", idx: nhlIdx },
};

function Row({ g, i, href }: { g: PopularGame; i?: number; href: string }) {
  return (
    <li className="border-b border-zinc-800">
      <Link href={href} className="group flex items-center gap-5 py-4 transition hover:bg-zinc-900 sm:gap-7">
        {i != null && <span className="w-8 shrink-0 text-right text-2xl text-zinc-100" style={display}>{String(i + 1).padStart(2, "0")}</span>}
        <div className="min-w-0 flex-1">
          <div className="truncate text-lg font-medium leading-tight group-hover:text-accent">{g.title}</div>
          <div className="mt-1 text-xs uppercase tracking-[0.12em] text-zinc-300">{[g.league, g.date, g.score].filter(Boolean).join(", ")}</div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-3xl leading-none text-zinc-100" style={display}>{g.avg ? g.avg.toFixed(1) : ""}</div>
          <div className="mt-1 text-[10px] uppercase tracking-[0.15em] text-zinc-400">{g.ratings ? `${g.ratings} rating${g.ratings === 1 ? "" : "s"}` : g.score ? "unrated" : "upcoming"}</div>
        </div>
      </Link>
    </li>
  );
}
function SideList({ title, items, empty }: { title: string; items: PopularGame[]; empty: string }) {
  return (
    <div>
      <h2 className="border-b border-zinc-700 pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">{title}</h2>
      {items.length === 0 ? <p className="py-4 text-sm text-zinc-400">{empty}</p> : (
        <ol>
          {items.map((e, i) => (
            <li key={e.id} className="border-b border-zinc-800">
              <Link href={e.href ?? "#"} className="group flex items-center gap-3 py-3 transition hover:bg-zinc-900">
                <span className="w-6 shrink-0 text-right text-lg text-zinc-100" style={display}>{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium group-hover:text-accent">{e.title}</span>
                  <span className="block truncate text-[10px] uppercase tracking-[0.12em] text-zinc-400">{e.league}</span>
                </span>
                <span className="text-lg leading-none text-zinc-100" style={display}>{e.avg ? e.avg.toFixed(1) : ""}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default async function SportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sport = getSport(slug);
  if (!sport) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Sport not found.</main>;
  const L = leaguesData as Record<string, { badge: string | null; logo: string | null }>;

  const page = LEAGUE_PAGES[slug];
  if (page) {
    const [recent, upcoming, players, coaches, latest] = await Promise.all([
      getPopularGames(10, 14, [page.lg]), getUpcomingGames(page.lg, 7),
      getPopularEntities("players", 8, 365, page.label), getPopularEntities("coaches", 6, 365, page.label),
      latestStarted(page.lg, page.idx),
    ]);
    const earliest = page.idx[0] ?? "";
    const badge = L[page.lg]?.badge ?? L[page.lg]?.logo ?? null;
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100">
        <div className="mx-auto max-w-6xl px-6 pb-24 pt-10">
          <BackLink fallback="/" />
          <header className="mt-6 flex items-end gap-5 border-b border-zinc-700 pb-6">
            {badge && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={badge} alt="" className="h-16 w-16 object-contain" />
            )}
            <h1 className="text-6xl leading-none tracking-tight sm:text-7xl" style={display}>{page.label}</h1>
          </header>

          <Link href={`/seasons/${page.lg}/${latest}`} className="group block border-b border-zinc-800 py-5 transition hover:bg-zinc-900">
            <div className="text-lg font-medium text-accent">Browse every {page.label} game</div>
            <div className="mt-1 text-xs uppercase tracking-[0.12em] text-zinc-300">Every season &amp; game starting from {earliest}</div>
          </Link>

          <div className="mt-10 grid gap-14 lg:grid-cols-[1fr_320px]">
            <section className="min-w-0">
              <h2 className="border-b border-zinc-700 pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">Recent</h2>
              <ol>{recent.map((g, i) => <Row key={g.id} g={g} i={i} href={`/game/${g.id}`} />)}</ol>
              {recent.length === 0 && <p className="py-6 text-sm text-zinc-400">No games in the last two weeks.</p>}
              {upcoming.length > 0 && (
                <>
                  <h2 className="mt-12 border-b border-zinc-700 pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">Upcoming</h2>
                  <ol>{upcoming.map((g) => <Row key={g.id} g={g} href={`/game/${g.id}`} />)}</ol>
                </>
              )}
            </section>
            <aside className="min-w-0 space-y-10">
              <SideList title="Trending players" items={players} empty="No player ratings yet. Be the first." />
              <SideList title="Trending coaches" items={coaches} empty="No coach ratings yet." />
            </aside>
          </div>
        </div>
      </main>
    );
  }

    if (slug === "mma") {
    const [events, fights, fighters] = await Promise.all([getRecentEvents(60, 10), getPopularFights(8, 365), getPopularEntities("fighters", 8, 365)]);
    const badge = L["ufc"]?.badge ?? L["ufc"]?.logo ?? null;
    // Cards ESPN has on its schedule that have not happened yet (scripts/import-ufc-upcoming.mjs).
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = (upcomingData as { events: { name: string; date: string; bouts: { a: string; b: string }[] }[] }).events.filter((e) => e.date >= today).slice(0, 6);
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100">
        <div className="mx-auto max-w-6xl px-6 pb-24 pt-10">
          <BackLink fallback="/" />
          <header className="mt-6 flex items-end gap-5 border-b border-zinc-700 pb-6">
            {badge && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={badge} alt="" className="h-16 w-16 object-contain" />
            )}
            <h1 className="text-6xl leading-none tracking-tight sm:text-7xl" style={display}>UFC</h1>
          </header>

          <Link href="/events" className="group block border-b border-zinc-800 py-5 transition hover:bg-zinc-900">
            <div className="text-lg font-medium text-accent">Browse every event</div>
            <div className="mt-1 text-xs uppercase tracking-[0.12em] text-zinc-300">UFC, PRIDE, Bellator &amp; more, by year</div>
          </Link>

          <div className="mt-10 grid gap-14 lg:grid-cols-[1fr_320px]">
            <section className="min-w-0">
              <h2 className="border-b border-zinc-700 pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">Recent</h2>
              <ol>{events.map((e, i) => <Row key={e.id} g={e} i={i} href={e.href ?? `/event/${e.id}`} />)}</ol>
              {events.length === 0 && <p className="py-6 text-sm text-zinc-400">No events on record yet.</p>}
              {upcoming.length > 0 && (
                <>
                  <h2 className="mt-12 border-b border-zinc-700 pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">Upcoming</h2>
                  <ol>
                    {upcoming.map((e) => (
                      <li key={e.name + e.date} className="flex items-center gap-5 border-b border-zinc-800 py-4 sm:gap-7">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-lg font-medium leading-tight">{e.name}</div>
                          <div className="mt-1 text-xs uppercase tracking-[0.12em] text-zinc-300">
                            {[new Date(`${e.date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }), e.bouts.length ? `${e.bouts.length} fights announced` : null].filter(Boolean).join(", ")}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </section>
            <aside className="min-w-0 space-y-10">
              <div>
                <h2 className="border-b border-zinc-700 pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">Champions</h2>
                {UFC_CHAMPIONS.map((d) => (
                  <div key={d.division} className="flex items-baseline justify-between gap-4 border-b border-zinc-800 py-2.5">
                    <span className="shrink-0 text-[10px] uppercase tracking-[0.12em] text-zinc-400">{d.division}</span>
                    <span className="min-w-0 text-right text-sm font-medium">
                      {d.slug ? <Link href={`/fighter/${d.slug}`} className="transition hover:text-accent">{d.name}</Link> : <span className="text-zinc-400">Vacant</span>}
                      {d.interim && <Link href={`/fighter/${d.interim.slug}`} className="block text-xs font-normal text-zinc-400 transition hover:text-accent">Interim: {d.interim.name}</Link>}
                    </span>
                  </div>
                ))}
              </div>
              <SideList title="Trending fights" items={fights} empty="No fight ratings yet. Be the first." />
              <SideList title="Trending fighters" items={fighters} empty="No fighter ratings yet." />
            </aside>
          </div>
        </div>
      </main>
    );
  }
  // Soccer / MMA / Boxing — unchanged for now
  const games = getGamesBySport(slug);
  const eras = getErasBySport(slug);
  const fighters = slug === "boxing" || slug === "mma" ? getFightersBySport(slug) : [];
  const latest = (idx: string[]) => idx[idx.length - 1] ?? "";
  const BROWSE: [string, string, string][] = slug === "soccer"
    ? [["epl", "Premier League", latest(eplIdx)], ["laliga", "La Liga", latest(laligaIdx)], ["seriea", "Serie A", latest(serieaIdx)], ["bundesliga", "Bundesliga", latest(bundesligaIdx)], ["ligue1", "Ligue 1", latest(ligue1Idx)]]
    : [];
  const head = "border-b border-zinc-700 pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100";
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-6xl px-6 pb-24 pt-10">
        <BackLink fallback="/" />
        <header className="mt-6 border-b border-zinc-700 pb-6">
          <h1 className="text-6xl leading-none tracking-tight sm:text-7xl" style={display}>{sport.name}</h1>
        </header>

        {BROWSE.map(([lg, name, cur]) => (
          <Link key={lg} href={`/seasons/${lg}/${cur}`} className="group block border-b border-zinc-800 py-5 transition hover:bg-zinc-900">
            <div className="text-lg font-medium text-accent">Browse every {name} game</div>
            <div className="mt-1 text-xs uppercase tracking-[0.12em] text-zinc-300">Every season, every game, ready to rate</div>
          </Link>
        ))}

        <div className="mt-10 grid gap-14 lg:grid-cols-[1fr_320px]">
          <section className="min-w-0">
            <h2 className={head}>Iconic games</h2>
            <ol>
              {games.map((g) => (
                <li key={g.id} className="border-b border-zinc-800">
                  <Link href={`/game/${g.id}`} className="group block py-4 transition hover:bg-zinc-900">
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="text-lg font-medium leading-tight group-hover:text-accent">{g.title}</span>
                      {g.championship && <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.15em] text-accent">Title</span>}
                    </div>
                    {g.blurb && <div className="mt-1 text-sm text-zinc-300">{g.blurb}</div>}
                    <div className="mt-1.5 text-xs uppercase tracking-[0.12em] text-zinc-400">{[g.league, g.date, g.score].filter(Boolean).join(", ")}</div>
                  </Link>
                </li>
              ))}
            </ol>
            {games.length === 0 && <p className="py-6 text-sm text-zinc-400">Nothing here yet.</p>}
          </section>
          <aside className="min-w-0 space-y-10">
            {eras.length > 0 && (
              <div>
                <h2 className={head}>Eras</h2>
                {eras.map((e) => (
                  <Link key={e.slug} href={`/era/${e.slug}`} className="group flex items-baseline justify-between gap-4 border-b border-zinc-800 py-3 transition hover:bg-zinc-900">
                    <span className="text-sm font-medium group-hover:text-accent">{e.name}</span>
                    <span className="shrink-0 text-[10px] uppercase tracking-[0.12em] text-zinc-400">{e.years}</span>
                  </Link>
                ))}
              </div>
            )}
            {fighters.length > 0 && (
              <div>
                <h2 className={head}>Legendary fighters</h2>
                {fighters.map((f) => (
                  <Link key={f.slug} href={`/fighter/${f.slug}`} className="group flex items-baseline justify-between gap-4 border-b border-zinc-800 py-3 transition hover:bg-zinc-900">
                    <span className="text-sm font-medium group-hover:text-accent">{f.name}</span>
                    {titleInfo(f).tag ? <span className={`shrink-0 text-[10px] font-semibold uppercase tracking-[0.15em] ${titleInfo(f).reigning ? "text-accent" : "text-zinc-400"}`}>{titleInfo(f).tag}</span> : null}
                  </Link>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
