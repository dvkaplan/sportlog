import { supabaseAdmin } from "./supabase-server";
import { playerInfo } from "./subjects";
import { roleOf, slugOf } from "./popular";
import { ALL_FIGHTERS } from "./all-fighters";

// GOAT rankings: the greatest of all time in each sport, by SportLog ratings.
//
// A plain average would let someone with three perfect scores outrank Michael Jordan, so two
// things stop that:
//
// 1. Every player's score is blended with WEIGHT imaginary ratings of PRIOR (a middling score):
//
//        score = (sum of real ratings + WEIGHT x PRIOR) / (number of real ratings + WEIGHT)
//
//    Someone with a few perfect scores stays close to PRIOR; someone rated highly by a lot of
//    people climbs well above it. WEIGHT grows with the site: it is the number of ratings that
//    the top quarter of rated players in that sport have, kept between MIN_WEIGHT and MAX_WEIGHT.
//
// 2. To appear at all, a player needs at least FLOOR_SHARE of the ratings that the most-rated
//    player in the sport has (so with 2,000 ratings on the leader, 200 are needed).
const PRIOR = 6.5;
const MIN_WEIGHT = 5;
const MAX_WEIGHT = 200;
const FLOOR_SHARE = 0.1;

export const GOAT_SPORTS: { key: string; label: string; noun: string }[] = [
  { key: "nba", label: "NBA", noun: "players" },
  { key: "nfl", label: "NFL", noun: "players" },
  { key: "mlb", label: "MLB", noun: "players" },
  { key: "nhl", label: "NHL", noun: "players" },
  { key: "soccer", label: "Soccer", noun: "players" },
  { key: "ufc", label: "UFC", noun: "fighters" },
];
export type Goat = { id: string; name: string; href: string; average: number; ratings: number; score: number };
export type GoatBoard = { weight: number; prior: number; floor: number; rated: number; top: Goat[] };

type Stat = { entity_type: string; entity_id: string; ratings: number; average: number };

async function allStats(): Promise<Stat[]> {
  const out: Stat[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await supabaseAdmin.from("entity_rating_stats").select("entity_type, entity_id, ratings, average")
      .in("entity_type", ["player", "fighter"]).order("entity_id").range(from, from + 999);
    if (error || !data) break;
    out.push(...(data as Stat[]));
    if (data.length < 1000) break;
  }
  return out;
}

export async function getGoats(limit = 10): Promise<Record<string, GoatBoard>> {
  const bySport: Record<string, Map<string, { name: string; href: string; n: number; sum: number }>> = {};
  for (const s of GOAT_SPORTS) bySport[s.key] = new Map();
  let stats: Stat[] = [];
  try { stats = await allStats(); } catch { /* table not there yet */ }

  for (const r of stats) {
    const n = Number(r.ratings), avg = Number(r.average);
    if (!n || Number.isNaN(avg)) continue;
    if (r.entity_type === "fighter") {
      const f = ALL_FIGHTERS.find((x) => x.slug === r.entity_id);
      if (!f || f.sport !== "mma") continue;
      bySport.ufc.set(f.slug, { name: f.name, href: `/fighter/${f.slug}`, n, sum: avg * n });
      continue;
    }
    const p = playerInfo(r.entity_id);
    if (!p?.sport || !bySport[p.sport]) continue;
    const slug = slugOf(p.name);
    if (roleOf(slug) === "coach") continue; // known for coaching, not playing
    // The same person can have more than one player page; count them as one.
    const cur = bySport[p.sport].get(slug);
    if (cur) { cur.n += n; cur.sum += avg * n; }
    else bySport[p.sport].set(slug, { name: p.name, href: `/player/${r.entity_id}`, n, sum: avg * n });
  }

  const boards: Record<string, GoatBoard> = {};
  for (const s of GOAT_SPORTS) {
    const people = [...bySport[s.key].entries()];
    const counts = people.map(([, p]) => p.n).sort((a, b) => a - b);
    const q3 = counts.length ? counts[Math.min(counts.length - 1, Math.floor(counts.length * 0.75))] : 0;
    const weight = Math.min(MAX_WEIGHT, Math.max(MIN_WEIGHT, q3));
    const floor = Math.max(1, Math.ceil((counts[counts.length - 1] ?? 0) * FLOOR_SHARE));
    const top = people
      .filter(([, p]) => p.n >= floor)
      .map(([id, p]) => ({ id, name: p.name, href: p.href, ratings: p.n, average: p.sum / p.n, score: (p.sum + weight * PRIOR) / (p.n + weight) }))
      .sort((a, b) => b.score - a.score || b.ratings - a.ratings || a.name.localeCompare(b.name))
      .slice(0, limit);
    boards[s.key] = { weight, prior: PRIOR, floor, rated: people.length, top };
  }
  return boards;
}
