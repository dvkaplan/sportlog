// Talking points for the home page: the latest headlines per league, from ESPN's public news feed.
//
//   node scripts/import-headlines.mjs
//
// Writes src/lib/headlines.json. Each headline gets a comment thread on the site, so a headline is
// kept for KEEP_DAYS after it was published (threads keep working while the headline is on file).
// Only the headline, its date and a link to the story are stored. If ESPN can't be reached,
// nothing is changed.
import { readFileSync, writeFileSync } from "fs";

const FILE = "src/lib/headlines.json";
const KEEP_DAYS = 30;
const PER_LEAGUE = 4; // new headlines taken per league per run
const FEEDS = [
  ["NFL", "football/nfl"], ["NBA", "basketball/nba"], ["MLB", "baseball/mlb"], ["NHL", "hockey/nhl"],
  ["Soccer", "soccer/eng.1"], ["UFC", "mma/ufc"],
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let existing = [];
try { existing = JSON.parse(readFileSync(FILE, "utf8")); } catch { /* first run */ }
const byId = new Map(existing.map((h) => [h.id, h]));
let reached = 0, added = 0;

for (const [league, feed] of FEEDS) {
  try {
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${feed}/news?limit=25`, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) { console.log(`${league}: HTTP ${res.status}`); continue; }
    const j = await res.json();
    reached++;
    let taken = 0;
    for (const a of j.articles ?? []) {
      if (taken >= PER_LEAGUE) break;
      const url = a?.links?.web?.href ?? "";
      const title = String(a?.headline ?? "").trim();
      // News stories only: no game recaps, video clips, fantasy or betting pieces, or subscriber-only stories.
      if (!a?.id || !title || !url || a.premium) continue;
      if (!["HeadlineNews", "Story"].includes(a.type)) continue;
      if (/\/(fantasy|betting|video|chalk)\//i.test(url)) continue;
      taken++;
      const id = String(a.id);
      if (byId.has(id)) continue;
      byId.set(id, { id, league, title, url: url.replace(/^http:/, "https:"), published: a.published ?? new Date().toISOString() });
      added++;
    }
  } catch { console.log(`${league}: network fail`); }
  await sleep(300);
}

if (reached === 0) {
  console.log("::warning::Headlines import: ESPN could not be reached, nothing was changed");
} else {
  const cutoff = new Date(Date.now() - KEEP_DAYS * 86400000).toISOString();
  const out = [...byId.values()].filter((h) => h.published >= cutoff).sort((a, b) => b.published.localeCompare(a.published));
  writeFileSync(FILE, JSON.stringify(out));
  console.log(`Headlines: ${out.length} on file, +${added} new ✓`);
}
