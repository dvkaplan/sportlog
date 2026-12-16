// Talking points for the home page and the debates page: the stories worth arguing about, per
// league, from ESPN's public news feed.
//
//   node scripts/import-headlines.mjs            fetch, score, keep the best
//   node scripts/import-headlines.mjs --review   no network: print how the headlines on file score
//
// Writes src/lib/headlines.json. Each headline gets a comment thread on the site, so a headline is
// kept for KEEP_DAYS after it was published. Only the headline, its date and a link to the story
// are stored. If ESPN can't be reached, nothing is changed.
//
// What gets through: trades, signings, firings and hirings, suspensions and investigations,
// season-ending injuries, retirements, sales and expansion, public feuds. What does not: previews,
// recaps, rankings, fantasy and betting pieces, quote stories ("X says he is ready"), routine
// injury updates, features and trivia. Each story gets a score from the words in its headline and
// summary plus what ESPN says about it, and only stories at or above MIN_SCORE are kept.
import { readFileSync, writeFileSync } from "fs";

const FILE = "src/lib/headlines.json";
const KEEP_DAYS = 30;
const PER_LEAGUE = 3;  // at most this many new headlines per league per run
const MIN_SCORE = 4;
const FEEDS = [
  ["NFL", "football/nfl"], ["NBA", "basketball/nba"], ["MLB", "baseball/mlb"], ["NHL", "hockey/nhl"],
  ["Soccer", "soccer/eng.1"], ["UFC", "mma/ufc"],
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// [points, pattern]. Checked against the headline; the summary counts at half weight.
const HOT = [
  [3, /\b(trade[sd]?|trading|acquires?|acquired|dealt to|swap|blockbuster)\b/i],
  [3, /\b(signs?|signed|signing|re-signs?|agrees? to|extension|free agen(t|cy)|waive[sd]?|released?|releases|cut by|claimed|transfer fee|joins|loan(ed)? to)\b/i],
  [3, /\b(fired?|fires|firing|sacked|sacks|ousted|dismissed as|parts? ways|steps? down|resigns?|resigned|hires?|hired|named (head coach|manager|coach|gm|general manager)|interim (coach|manager))\b/i],
  [3, /\b(suspend(s|ed)?|suspension|banned|ban\b|fined|arrest(ed)?|charged|indicted|lawsuit|sued|sues|investigat(ion|ed|ing)|probe|violat(ion|ed)|tampering|doping|positive test|gambling|stripped|vacates?|vacated)\b/i],
  [3, /\b(out for (the )?(season|year)|season-ending|torn|acl|achilles|out indefinitely|undergo(es)? surgery|career-ending|injured reserve)\b/i],
  [3, /\b(benched|demands?|requests? (a )?trade|wants out|holdout|holding out|feud|rift|ultimatum|standoff|saga|dispute|walks out|blasts|rips|slams|calls out|controvers(y|ial)|backlash|apologi[sz]es?)\b/i],
  [2, /\b(retires?|retired|retirement|retiring|unretires?|comeback|hall of fame|mvp|record-breaking|breaks? (the |an? )?[a-z-]* ?record|historic|first (player|team|woman|man|time) )\b/i],
  [2, /\b(expansion|franchises?|relocat(e|es|ion)|sale of|sold|buys?|purchase|owner(s|ship)?|lockout|strike|cba|rule changes?|new stadium|stadium|salary cap|playoff format)\b/i],
  [2, /\b(title fight|to headline|booked|pulls out|withdraws?|withdrawn|misses weight|exit|leaves?|leaving|departs?|departure)\b/i],
  [1, /\b(contract|announces?|confirmed|officially|champion(ship)?|clinch(es|ed)?|eliminated|upsets?|stunning|shocking|surprise)\b/i],
];
const COLD = [
  [5, /\b(fantasy|start[ -/]?sit|sleepers?|waiver wire|dfs|betting|odds|best bets|prop bets?|expert picks|picks and predictions|picks against|our picks|parlay)\b/i],
  [5, /\b(power rankings?|rankings?|ranked|ranking|tiers?|top \d+|best and worst|all-prospect|all-rookie|mock draft|big board)\b/i],
  [5, /^(which|who|what|how|why|when|where|inside|meet|the story of|the fight life|the making of)\b/i],
  [5, /\?\s*$/],
  [4, /\b(preview|predictions?|what to watch|how to watch|viewer'?s guide|schedule|tv channel|streaming|start time|what to know|things to know|everything (you need|to know)|explained|guide|tracker|live updates|as it happened)\b/i],
  [4, /\b(takeaways?|what we learned|grades?|report card|winners and losers|overreactions?|stock (up|down|watch)|highlights|recap|best moments|top plays|photos|uniforms?|arrivals|outfits|reaction)\b/i],
  [4, /\b(buzz|rumou?rs?,? news|rumou?r mill|notebook|mailbag|intel|roundup|latest on|and more|state of|most .* in history|all-time)\b/i],
  [3, /\b(cleared to play|expected to play|set to return|returns? to practice|questionable|probable|doubtful|day-to-day|game-time decision|limited in practice|to start|will start|starting (qb|pitcher|lineup)|in latest step|recovery)\b/i],
  [2, /\b(says?|said|talks|discuss(es)?|reflects|opens up|hears?|heard|doubters?|receipts|motivated|confident|ready for|excited|not worried|dismisses|shrugs off|insists|believes|hopes|expects|praises|credits|eyes|eyeing|wants to)\b/i],
  [2, /\b(preseason|pre-season|practice|training camp|minicamp|otas|workouts?|friendly|exhibition)\b/i],
];

export function score(title, summary = "", extra = {}) {
  let s = 0;
  for (const [pts, re] of HOT) { if (re.test(title)) s += pts; else if (summary && re.test(summary)) s += pts / 2; }
  for (const [pts, re] of COLD) { if (re.test(title)) s -= pts; }
  if (extra.type === "HeadlineNews") s += 2;                 // ESPN's own label for hard news
  if (extra.athletes >= 1 && extra.athletes <= 4) s += 1;    // about a named player or two
  if (extra.athletes > 6 || extra.teams > 4) s -= 3;         // a roundup that touches everybody
  return s;
}

let existing = [];
try { existing = JSON.parse(readFileSync(FILE, "utf8")); } catch { /* first run */ }
// Headlines filed before scoring existed have no score: judge them on the headline alone.
const scoreOnFile = (h) => (typeof h.score === "number" ? h.score : score(h.title) + 2);

if (process.argv.includes("--review")) {
  for (const h of [...existing].sort((a, b) => scoreOnFile(b) - scoreOnFile(a))) console.log(`${scoreOnFile(h) >= MIN_SCORE ? "keep" : "drop"} ${String(scoreOnFile(h)).padStart(5)}  ${h.league.padEnd(6)} ${h.title}`);
  process.exit(0);
}

const byId = new Map(existing.map((h) => [h.id, h]));
let reached = 0, added = 0, seen = 0;

for (const [league, feed] of FEEDS) {
  try {
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${feed}/news?limit=50`, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) { console.log(`${league}: HTTP ${res.status}`); continue; }
    const j = await res.json();
    reached++;
    const picks = [];
    for (const a of j.articles ?? []) {
      const url = a?.links?.web?.href ?? "";
      const title = String(a?.headline ?? "").trim();
      // News stories only: no game recaps, previews, video clips or subscriber-only stories.
      if (!a?.id || !title || !url || a.premium) continue;
      if (!["HeadlineNews", "Story"].includes(a.type)) continue;
      if (/\/(fantasy|betting|video|chalk)\//i.test(url)) continue;
      seen++;
      const cats = Array.isArray(a.categories) ? a.categories : [];
      const pts = score(title, String(a?.description ?? ""), {
        type: a.type,
        athletes: cats.filter((c) => c?.type === "athlete").length,
        teams: cats.filter((c) => c?.type === "team").length,
      });
      if (pts >= MIN_SCORE) picks.push({ id: String(a.id), league, title, url: url.replace(/^http:/, "https:"), published: a.published ?? new Date().toISOString(), score: pts });
    }
    picks.sort((x, y) => y.score - x.score || y.published.localeCompare(x.published));
    for (const p of picks.slice(0, PER_LEAGUE)) { if (!byId.has(p.id)) added++; byId.set(p.id, { ...byId.get(p.id), ...p }); }
    console.log(`${league}: ${picks.length} worth discussing${picks[0] ? `, top: "${picks[0].title}" (${picks[0].score})` : ""}`);
  } catch { console.log(`${league}: network fail`); }
  await sleep(300);
}

if (reached === 0) {
  console.log("::warning::Headlines import: ESPN could not be reached, nothing was changed");
} else {
  const cutoff = new Date(Date.now() - KEEP_DAYS * 86400000).toISOString();
  const out = [...byId.values()].filter((h) => h.published >= cutoff && scoreOnFile(h) >= MIN_SCORE).sort((a, b) => b.published.localeCompare(a.published));
  writeFileSync(FILE, JSON.stringify(out));
  console.log(`Headlines: ${out.length} on file, +${added} new out of ${seen} stories looked at \u2713`);
}
