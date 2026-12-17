import { readFile, readdir } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import teamsData from "@/lib/teams.json";
import { resolveTeam } from "@/lib/team-ids";

// A team's latest and next games, taken from Sportlog's own season files so that every played
// game links to its Sportlog game page. (The team page used to list TheSportsDB's events, whose
// ids have no page here.) Answers `covered: false` for leagues with no season files, such as MLS,
// and the team page then falls back to TheSportsDB's list.

type Row = { id: string; date: string; away: string; home: string; as: number | null; hs: number | null; ot?: boolean };
type Team = { idTeam: string; strTeam: string; strLeague: string | null };
const FOLDER: Record<string, string> = {
  NBA: "nba", NFL: "nfl", NHL: "nhl", MLB: "mlb",
  "English Premier League": "epl", "Spanish La Liga": "laliga", "Italian Serie A": "seriea", "German Bundesliga": "bundesliga", "French Ligue 1": "ligue1",
};
const SHOWN = 5;

// The two newest seasons of a league, parsed once per server instance (the files only change on deploy).
const cache = new Map<string, Promise<{ season: string; rows: Row[] }[]>>();
function seasons(lg: string) {
  let p = cache.get(lg);
  if (!p) {
    p = (async () => {
      const dir = path.join(process.cwd(), "src", "lib", "seasons", lg);
      const files = (await readdir(dir)).filter((f) => /^\d{4}.*\.json$/.test(f)).sort().slice(-2);
      const out: { season: string; rows: Row[] }[] = [];
      for (const f of files) {
        try { out.push({ season: f.replace(/\.json$/, ""), rows: JSON.parse(await readFile(path.join(dir, f), "utf8")) as Row[] }); } catch { /* skip an unreadable file */ }
      }
      return out;
    })().catch(() => []);
    cache.set(lg, p);
  }
  return p;
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!/^\d{1,12}$/.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const team = (teamsData as Team[]).find((t) => t.idTeam === id);
  const lg = team ? FOLDER[team.strLeague ?? ""] : undefined;
  if (!lg) return NextResponse.json({ covered: false, recent: [], upcoming: [] });

  const mine: Row[] = [];
  for (const { season, rows } of await seasons(lg)) {
    const known = new Map<string, boolean>(); // season-file team name -> is it this team
    const isMine = (name: string) => {
      let v = known.get(name);
      if (v === undefined) { v = resolveTeam(lg, name, season)?.idTeam === id; known.set(name, v); }
      return v;
    };
    for (const g of rows) if (g.id && g.date && g.home && g.away && (isMine(g.home) || isMine(g.away))) mine.push(g);
  }
  const today = new Date().toISOString().slice(0, 10);
  const title = (g: Row) => `${g.away} at ${g.home}`;
  const recent = mine.filter((g) => g.as != null && g.hs != null).sort((a, b) => b.date.localeCompare(a.date)).slice(0, SHOWN)
    .map((g) => ({ id: g.id, date: g.date.slice(0, 10), title: title(g), score: `${g.as}–${g.hs}${g.ot ? " (OT)" : ""}` }));
  const upcoming = mine.filter((g) => (g.as == null || g.hs == null) && g.date.slice(0, 10) >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, SHOWN)
    .map((g) => ({ id: g.id, date: g.date.slice(0, 10), title: title(g) }));
  return NextResponse.json({ covered: true, recent, upcoming }, { headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" } });
}
