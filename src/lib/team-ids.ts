import teamsData from "@/lib/teams.json";
import aliasData from "@/lib/team-aliases.json";

// Season files name teams the way the league did that year ("LA Clippers",
// "Seattle SuperSonics", "Man United"). Team pages exist only for today's
// clubs, so this turns a name from a season file into the page it belongs to.
type Team = { idTeam: string; strTeam: string; strLeague: string | null; strSport: string | null; strAlternate: string | null };
type Rule = { from?: number; to?: number; team: string | null };
const TEAMS = teamsData as Team[];
const ALIASES = aliasData as Record<string, Record<string, string | null | Rule[]>>;
const MAJOR: Record<string, string> = { nfl: "NFL", nba: "NBA", nhl: "NHL", mlb: "MLB" };

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const pools = new Map<string, Team[]>();
const pool = (league: string) => {
  let p = pools.get(league);
  if (!p) {
    p = MAJOR[league]
      ? TEAMS.filter((t) => t.strLeague === MAJOR[league])
      : TEAMS.filter((t) => t.strSport === "Soccer" && !(t.strLeague ?? "").includes("Major League Soccer"));
    pools.set(league, p);
  }
  return p;
};

/** The team a season-file name belongs to today, or null when that club has no page. */
export function resolveTeam(league: string, name: string, season: string): Team | null {
  const teams = pool(league);
  const exact = (n: string) => teams.find((t) => fold(t.strTeam) === fold(n)) ?? null;
  const alias = ALIASES[league]?.[name];
  if (alias === null) return null;
  if (typeof alias === "string") return exact(alias);
  if (Array.isArray(alias)) {
    const year = Number(season.slice(0, 4));
    const rule = alias.find((r) => (r.from == null || year >= r.from) && (r.to == null || year <= r.to));
    if (rule) return rule.team ? exact(rule.team) : null;
  }
  return exact(name) ?? teams.find((t) => (t.strAlternate ?? "").split(",").some((a) => a.trim() && fold(a) === fold(name))) ?? null;
}
