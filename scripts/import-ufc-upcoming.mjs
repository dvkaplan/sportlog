// Upcoming UFC cards and fighter photos, from ESPN's public schedule.
//
//   node scripts/import-ufc-upcoming.mjs
//
// Writes  src/lib/ufc-upcoming.json   the cards on ESPN's schedule that have not happened yet
//         src/lib/ufc-espn-ids.json   fighter page -> ESPN athlete id, used for a photo when a fighter has none
//
// Results do not come from here: finished cards arrive through import-fight-stats.mjs. This only
// adds what is coming next. It never fails the job: if ESPN can't be reached nothing is changed.
import { readFileSync, writeFileSync } from "fs";

const BASE = "https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard";
const UP = "src/lib/ufc-upcoming.json", IDS = "src/lib/ufc-espn-ids.json";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slugify = (n) =>
  (n ?? "").toLowerCase()
    .replace(/\u0142/g, "l").replace(/\u00f8/g, "o").replace(/\u0111/g, "d").replace(/\u00e6/g, "ae").replace(/\u00df/g, "ss").replace(/\u00fe/g, "th")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const get = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
};
// ESPN gives start times in UTC; a Saturday night card in the US is already Sunday there.
const usDay = (isoTime) => new Date(Date.parse(isoTime) - 8 * 3600000).toISOString().slice(0, 10);
const compact = (d) => d.replace(/-/g, "");

try {
  let ids = {};
  try { ids = JSON.parse(readFileSync(IDS, "utf8")); } catch { /* first run */ }
  // Pages that exist, so a photo id is filed under the right page even when ESPN spells a name differently.
  let pages = new Set();
  try { pages = new Set(JSON.parse(readFileSync("src/lib/ufc-fighters.json", "utf8")).map((f) => f[0])); } catch { /* optional */ }
  try { for (const m of readFileSync("src/lib/fighters.ts", "utf8").matchAll(/slug:\s*"([^"]+)"/g)) pages.add(m[1]); } catch { /* optional */ }

  const readEvent = (ev) => {
    const bouts = [];
    for (const c of ev?.competitions ?? []) {
      const sides = [...(c?.competitors ?? [])].sort((x, y) => (x?.order ?? 0) - (y?.order ?? 0));
      const names = sides.map((s) => String(s?.athlete?.fullName ?? s?.athlete?.displayName ?? "").trim());
      for (const s of sides) {
        const name = String(s?.athlete?.fullName ?? s?.athlete?.displayName ?? "").trim();
        const id = String(s?.id ?? s?.athlete?.id ?? "");
        const slug = slugify(name);
        if (slug && /^\d+$/.test(id) && (pages.size === 0 || pages.has(slug))) ids[slug] = id;
      }
      // ESPN holds a place for fights that are not announced yet ("TBA vs Opponent TBA").
      if (names.some((n) => /^(opponent )?(tba|tbd)$/i.test(n))) continue;
      if (names.length === 2 && names[0] && names[1]) bouts.push({ a: names[0], b: names[1], weightclass: String(c?.type?.abbreviation ?? c?.type?.text ?? "").trim() });
    }
    return bouts;
  };

  const first = await get(BASE);
  const today = new Date().toISOString().slice(0, 10);
  const byKey = new Map();
  const put = (name, when, bouts) => {
    const date = usDay(when);
    if (!name || date < today) return;
    const key = slugify(name);
    const prev = byKey.get(key);
    byKey.set(key, { name, date, bouts: bouts?.length ? bouts : prev?.bouts ?? [] });
  };
  for (const ev of first?.events ?? []) if (ev?.status?.type?.state !== "post" && !ev?.status?.type?.completed) put(String(ev?.name ?? "").trim(), ev?.date, readEvent(ev));
  const calendar = (first?.leagues?.[0]?.calendar ?? []).filter((c) => c && typeof c === "object" && c.label && c.startDate);
  for (const c of calendar) put(String(c.label).trim(), c.startDate, null);

  // Fight lists for the next few cards that ESPN did not include in the first answer.
  const need = [...byKey.values()].filter((e) => e.bouts.length === 0).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  for (const e of need) {
    try {
      const day = new Date(`${e.date}T12:00:00Z`);
      const next = new Date(day.getTime() + 86400000).toISOString().slice(0, 10);
      const j = await get(`${BASE}?dates=${compact(e.date)}-${compact(next)}`);
      const hit = (j?.events ?? []).find((ev) => slugify(ev?.name) === slugify(e.name));
      if (hit) e.bouts = readEvent(hit);
    } catch { /* keep the card without its fights */ }
    await sleep(400);
  }

  const events = [...byKey.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (events.length === 0 && calendar.length === 0) throw new Error("ESPN answered without a schedule");
  writeFileSync(UP, JSON.stringify({ updated: today, events }, null, 1));
  writeFileSync(IDS, JSON.stringify(ids));
  console.log(`UFC upcoming: ${events.length} cards (${events.filter((e) => e.bouts.length).length} with fights listed), ${Object.keys(ids).length} fighter photo ids \u2713`);
} catch (e) {
  console.log(`::warning::UFC upcoming cards: ESPN could not be read, nothing was changed (${e?.message ?? e})`);
}
