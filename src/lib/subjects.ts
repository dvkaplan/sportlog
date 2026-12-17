import { readFile } from "fs/promises";
import path from "path";
import { getGame } from "./data";
import { getEvent } from "./events";
import { ALL_FIGHTERS } from "./all-fighters";
import playersData from "./players.json";
import teamsData from "./teams.json";
import coachUniverseData from "./coach-universe.json";
import coachMediaData from "./coach-media.json";
import nbaMissing from "./nba-missing-players.json";
import nflMissing from "./nfl-missing-players.json";
import mlbMissing from "./mlb-missing-players.json";
import nhlMissing from "./nhl-missing-players.json";
import soccerUniv from "./soccer-player-ids.json";

// What a rating or review is about: a title, a link back to it, and a short line of context.
export type Subject = { title: string; href: string | null; meta: string };

export const LEAGUE_NAME: Record<string, string> = { nfl: "NFL", nba: "NBA", nhl: "NHL", mlb: "MLB", epl: "Premier League", laliga: "La Liga", seriea: "Serie A", bundesliga: "Bundesliga", ligue1: "Ligue 1" };
const CROSS_YEAR = ["nba", "nhl", "epl", "laliga", "seriea", "bundesliga", "ligue1"];
export const longDate = (d: string) => {
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
};

// Season files are read once per server instance; they only change on deploy.
type SeasonGame = { id: string; away: string; home: string; date: string };
const seasonCache = new Map<string, Promise<SeasonGame[]>>();
function seasonGames(lg: string, season: string) {
  const key = `${lg}/${season}`;
  let p = seasonCache.get(key);
  if (!p) {
    p = readFile(path.join(process.cwd(), "src", "lib", "seasons", lg, `${season}.json`), "utf8").then((t) => JSON.parse(t) as SeasonGame[]).catch(() => []);
    seasonCache.set(key, p);
  }
  return p;
}

export async function gameSubject(gameId: string): Promise<Subject> {
  const season = gameId.match(/^season-([a-z0-9]+)-(.+)$/);
  if (season) return { title: `${season[2]} ${LEAGUE_NAME[season[1]] ?? season[1].toUpperCase()} Season`, href: `/seasons/${season[1]}/${season[2]}`, meta: "Season" };

  if (gameId.startsWith("event-")) {
    const slug = gameId.slice(6);
    const ev = getEvent(slug);
    return { title: ev?.name ?? slug, href: `/event/${slug}`, meta: ev?.date ? `Event, ${ev.date}` : "Event" };
  }

  // Classic games and fights first: an id such as "nba-2013-finals-g6" also looks like a season game.
  const classic = getGame(gameId);
  if (classic) return { title: classic.title, href: `/game/${gameId}`, meta: [classic.league, classic.date ? longDate(classic.date) : ""].filter(Boolean).join(", ") };

  const hm = gameId.match(/^(nfl|nba|nhl|mlb|epl|laliga|seriea|bundesliga|ligue1)-(\d{4})/);
  if (hm) {
    const lg = hm[1], yr = Number(hm[2]);
    const candidates = CROSS_YEAR.includes(lg)
      ? [`${yr - 1}-${String(yr % 100).padStart(2, "0")}`, `${yr}-${String((yr + 1) % 100).padStart(2, "0")}`]
      : [String(yr)];
    for (const s of candidates) {
      const g = (await seasonGames(lg, s)).find((x) => x.id === gameId);
      if (g) return { title: `${g.away} at ${g.home}`, href: `/game/${gameId}`, meta: `${LEAGUE_NAME[lg]}, ${longDate(g.date)}` };
    }
    return { title: `${LEAGUE_NAME[lg]} game`, href: `/game/${gameId}`, meta: LEAGUE_NAME[lg] };
  }

  return { title: "Game", href: `/game/${gameId}`, meta: "" };
}

const SPORT_KEY: Record<string, string> = { basketball: "nba", "american football": "nfl", baseball: "mlb", "ice hockey": "nhl", soccer: "soccer" };
type TsdbPlayer = { idPlayer: string; strPlayer: string; strLeague: string | null; strSport: string | null };
let playerIndex: Map<string, TsdbPlayer> | null = null;
const tsdbPlayer = (id: string) => {
  playerIndex ??= new Map((playersData as TsdbPlayer[]).map((p) => [p.idPlayer, p]));
  return playerIndex.get(id);
};
const GENERATED: Record<string, { key: string; list: unknown; league: string }> = {
  nba: { key: "nbaId", list: nbaMissing, league: "NBA" }, nfl: { key: "nflId", list: nflMissing, league: "NFL" },
  mlb: { key: "mlbId", list: mlbMissing, league: "MLB" }, nhl: { key: "nhlId", list: nhlMissing, league: "NHL" },
};

// A player by id: name, and which sport bucket they belong to (nba, nfl, mlb, nhl, soccer).
export function playerInfo(id: string): { name: string; sport: string | null; league: string | null } | null {
  const p = tsdbPlayer(id);
  if (p) return { name: p.strPlayer, sport: SPORT_KEY[(p.strSport ?? "").toLowerCase()] ?? null, league: p.strLeague };
  const m = id.match(/^(nba|nfl|mlb|nhl)-(.+)$/);
  if (m && GENERATED[m[1]]) {
    const hit = (GENERATED[m[1]].list as Record<string, string>[]).find((x) => x[GENERATED[m[1]].key] === m[2]);
    if (hit) return { name: hit.name, sport: m[1], league: GENERATED[m[1]].league };
  }
  if (id.startsWith("soc-")) {
    const nm = (soccerUniv as { names: Record<string, string> }).names[id.slice(4)];
    if (nm) return { name: nm, sport: "soccer", league: "Soccer" };
  }
  return null;
}

export function entitySubject(type: string, id: string): Subject {
  if (type === "player") {
    const p = playerInfo(id);
    return { title: p?.name ?? "Player", href: `/player/${id}`, meta: ["Player", p?.league].filter(Boolean).join(", ") };
  }
  if (type === "coach") {
    const cu = (coachUniverseData as Record<string, { name: string; leagues: string[] }>)[id];
    const cm = (coachMediaData as Record<string, { name: string }>)[id];
    return { title: cu?.name ?? cm?.name ?? "Coach", href: `/coach/${id}`, meta: ["Coach", ...(cu?.leagues ?? [])].join(", ") };
  }
  if (type === "team") {
    const t = (teamsData as { idTeam: string; strTeam: string; strLeague: string | null }[]).find((x) => x.idTeam === id);
    return { title: t?.strTeam ?? "Team", href: `/team/${id}`, meta: ["Team", t?.strLeague].filter(Boolean).join(", ") };
  }
  if (type === "fighter") {
    const f = ALL_FIGHTERS.find((x) => x.slug === id);
    return { title: f?.name ?? "Fighter", href: `/fighter/${id}`, meta: ["Fighter", f?.division].filter(Boolean).join(", ") };
  }
  return { title: id, href: null, meta: type };
}
