// Keeps UFC fighters, their fight records and the champions up to date from the fight data the
// nightly job already downloads. No network: it only reads files written earlier in the chain.
//
//   node scripts/build-ufc-fighters.mjs
//
// Reads   src/lib/fight-stats.json, fight-games.json, events.json, fighters.ts, ufc-roster.json
// Writes  src/lib/ufc-fighters.json   a page for every fighter who has fought in the UFC
//         src/lib/ufc-bouts.json      every fighter's UFC fights, newest first
//         src/lib/ufc-champions.json  who holds each belt, worked out from the title fights
//
// Run it after import-fight-stats, merge-twin-fights and build-events. It never fails the job:
// on any problem it prints a warning and leaves the three files as they were.
import { readFileSync, writeFileSync } from "fs";

const slugify = (n) =>
  (n ?? "")
    .toLowerCase()
    .replace(/\u0142/g, "l").replace(/\u00f8/g, "o").replace(/\u0111/g, "d")
    .replace(/\u00e6/g, "ae").replace(/\u00df/g, "ss").replace(/\u00fe/g, "th")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const iso = (d) => {
  const s = String(d ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const t = Date.parse(`${s} UTC`);
  return Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10);
};
const read = (f) => JSON.parse(readFileSync(f, "utf8"));

// The fight data spells a few people differently from their page on the site.
const NAME_ALIAS = {
  "mirko-filipovic": "mirko-cro-cop", "mauricio-rua": "shogun-rua", "quinton-jackson": "quinton-rampage-jackson",
  "cristiane-justino": "cris-cyborg", "rogerio-nogueira": "antonio-rogerio-nogueira", "david-abbott": "tank-abbott",
  "kevin-ferguson": "kimbo-slice", "shara-magomedov": "sharabutdin-magomedov", "junyong-park": "park-jun-yong",
  "dooho-choi": "choi-doo-ho", "hyunsung-park": "park-hyun-sung", "zach-reese": "zachary-reese",
  "diego-ferreira": "carlos-diego-ferreira", "abus-magomedov": "abusupiyan-magomedov", "gabe-green": "gabriel-green",
  "rongzhu": "rong-zhu", "alatengheili": "alateng-heili", "aoriqileng": "aori-qileng", "sumudaerji": "su-mudaerji",
  "bia-mesquita": "beatriz-mesquita", "mizuki": "mizuki-inoue", "montserrat-conejo-ruiz": "montserrat-ruiz",
};
const CLASSES = ["Women's Strawweight", "Women's Flyweight", "Women's Bantamweight", "Women's Featherweight", "Light Heavyweight", "Super Heavyweight", "Heavyweight", "Middleweight", "Welterweight", "Lightweight", "Featherweight", "Bantamweight", "Flyweight", "Strawweight"];
const classOf = (wc) => CLASSES.find((c) => String(wc ?? "").toLowerCase().includes(c.toLowerCase())) ?? null;
const ACTIVE_DAYS = 730;      // fought in the UFC within two years = active
const BELT_STALE_DAYS = 915;  // no title fight in a division for 30 months = nobody is shown as champion

try {
  const stats = read("src/lib/fight-stats.json");
  const games = read("src/lib/fight-games.json");
  const gameById = Object.fromEntries(games.map((g) => [g.id, g]));
  let eventIds = new Set();
  try { eventIds = new Set(read("src/lib/events.json").flatMap((e) => e.fights.map((f) => f.gameId))); } catch { /* optional */ }

  // Fighters who already have a page: the hand-written list and the older roster import.
  const src = readFileSync("src/lib/fighters.ts", "utf8");
  const curated = [...src.matchAll(/slug:\s*"([^"]+)",\s*name:\s*"([^"]+)",\s*sport:\s*"(\w+)"/g)].map((m) => ({ slug: m[1], name: m[2], sport: m[3] }));
  let oldRoster = [];
  try { oldRoster = read("src/lib/ufc-roster.json"); } catch { /* none */ }
  const curatedSlugs = new Set(curated.map((c) => c.slug));
  const siteSlug = new Map(); // spelling from the fight data -> slug of the page on the site
  for (const f of [...oldRoster, ...curated.filter((c) => c.sport === "mma")]) { siteSlug.set(slugify(f.name), f.slug); siteSlug.set(f.slug, f.slug); }
  const known = new Set([...curatedSlugs, ...oldRoster.map((r) => r.slug)]);
  const slugOf = (name) => {
    const s = slugify(name);
    if (NAME_ALIAS[s] && known.has(NAME_ALIAS[s])) return NAME_ALIAS[s];
    return siteSlug.get(s) ?? s;
  };

  // 1) Every UFC bout once. The same bout can be on file twice under two ids.
  const bouts = new Map();
  for (const [id, st] of Object.entries(stats)) {
    const g = gameById[id];
    const date = iso(g?.date);
    const [fa, fb] = st.fighters ?? [];
    if (!g || !date || !fa?.name || !fb?.name) continue;
    const a = { name: fa.name.trim(), slug: slugOf(fa.name) }, b = { name: fb.name.trim(), slug: slugOf(fb.name) };
    if (!a.slug || !b.slug || a.slug === b.slug) continue;
    const score = String(g.score ?? "").trim();
    const m = score.match(/^(.*?) by (.*)$/);
    let winner = null, method = String(st.method ?? "").trim();
    if (m) {
      const w = slugOf(m[1]);
      winner = w === a.slug ? "a" : w === b.slug ? "b" : null;
      if (m[2].trim()) method = m[2].trim();
    }
    let draw = false;
    if (!winner) {
      const text = `${score} ${st.method ?? ""}`;
      draw = /draw|decision/i.test(text) && !/no contest|overturn|\bnc\b/i.test(text);
      if (score && !m) method = score;
    }
    const key = `${[a.slug, b.slug].sort().join("|")}|${date}`;
    const prev = bouts.get(key);
    if (prev && (eventIds.has(prev.id) || !eventIds.has(id))) continue; // keep the id the event page uses
    bouts.set(key, { id, date, a, b, winner, draw, method, event: String(st.event ?? "").trim(), weightclass: String(st.weightclass ?? "").trim() });
  }
  const all = [...bouts.values()].sort((x, y) => x.date.localeCompare(y.date));
  if (all.length < 5000) throw new Error(`only ${all.length} UFC bouts found, expected thousands`);

  // 2) Each fighter's UFC fights.
  const byFighter = new Map();
  for (const bt of all) {
    for (const side of ["a", "b"]) {
      const me = bt[side], them = bt[side === "a" ? "b" : "a"];
      const result = bt.winner ? (bt.winner === side ? "W" : "L") : bt.draw ? "D" : "NC";
      const f = byFighter.get(me.slug) ?? { slug: me.slug, name: me.name, fights: [] };
      f.name = me.name; // latest spelling
      f.fights.push({ date: bt.date, id: bt.id, opp: them.name, oppSlug: them.slug, result, method: bt.method, event: bt.event, cls: classOf(bt.weightclass), title: /title bout/i.test(bt.weightclass) && /^UFC /i.test(bt.weightclass) });
      byFighter.set(me.slug, f);
    }
  }
  const today = new Date().toISOString().slice(0, 10);
  const daysAgo = (d) => Math.round((Date.parse(today) - Date.parse(d)) / 86400000);
  const newest = all[all.length - 1].date;
  if (daysAgo(newest) > 16) console.log(`::warning::UFC data: the newest card on file is from ${newest}. The fight results source may have stopped updating.`);

  // 3) Pages for everyone who is not on the hand-written list.
  const oldBySlug = new Map(oldRoster.map((r) => [r.slug, r]));
  const fighters = [];
  for (const f of byFighter.values()) {
    if (curatedSlugs.has(f.slug)) continue;
    const fs = f.fights;
    const last = fs[fs.length - 1], first = fs[0];
    // Weight class of the latest fight that names one; a catchweight-only fighter takes the opponent's class.
    const lastClass = (x) => [...(x?.fights ?? [])].reverse().map((y) => y.cls).find(Boolean) ?? null;
    const known = lastClass(f) ?? oldBySlug.get(f.slug)?.division ?? [...fs].reverse().map((x) => lastClass(byFighter.get(x.oppSlug))).find(Boolean) ?? null;
    const division = known ?? (Number(first.date.slice(0, 4)) < 2001 ? "Open weight" : "Catchweight");
    const w = fs.filter((x) => x.result === "W").length, l = fs.filter((x) => x.result === "L").length, d = fs.filter((x) => x.result === "D").length;
    const active = daysAgo(last.date) <= ACTIVE_DAYS;
    const years = first.date.slice(0, 4) === last.date.slice(0, 4) ? first.date.slice(0, 4) : `${first.date.slice(0, 4)}\u2013${last.date.slice(0, 4)}`;
    fighters.push({ slug: f.slug, name: oldBySlug.get(f.slug)?.name ?? f.name, division, era: active ? "Active" : years, record: `${w}\u2013${l}${d ? `\u2013${d}` : ""}` });
  }
  // Roster fighters the fight data has no bouts for keep the page they had.
  for (const r of oldRoster) if (!byFighter.has(r.slug) && !curatedSlugs.has(r.slug)) fighters.push({ slug: r.slug, name: r.name, division: r.division, era: r.era ?? "Active", record: r.record ?? "" });
  fighters.sort((x, y) => x.name.localeCompare(y.name));

  // 4) Champions, from the title fights in order.
  //    - The winner of a title fight holds the belt.
  //    - A title fight without the champion in it means the champion gave the belt up before it.
  //    - If that fight has no winner, an interim champion taking part is treated as promoted.
  const belts = {}; // division -> { champ, since, defenses, interim, lastTitle }
  const reigns = {}; // slug -> { division -> count }
  const nameOf = (slug) => byFighter.get(slug)?.name ?? slug;
  const crown = (div, slug, date) => {
    const b = belts[div];
    if (b.champ !== slug) { b.champ = slug; b.since = date; b.defenses = 0; ((reigns[slug] ??= {})[div] = (reigns[slug][div] ?? 0) + 1); }
    else b.defenses++;
  };
  for (const bt of all) {
    const m = bt.weightclass.match(/^UFC (Interim )?(.+?) Title Bout$/i);
    const div = m ? classOf(m[2]) : null;
    if (!div || /tournament/i.test(bt.weightclass)) continue;
    const b = (belts[div] ??= { champ: null, since: null, defenses: 0, interim: null, lastTitle: null });
    const sides = [bt.a.slug, bt.b.slug];
    const win = bt.winner ? bt[bt.winner].slug : null;
    if (m[1]) { if (win) b.interim = { slug: win, since: bt.date }; continue; }
    b.lastTitle = bt.date;
    if (b.champ && !sides.includes(b.champ)) { b.champ = null; b.since = null; b.defenses = 0; }
    if (win) crown(div, win, bt.date);
    else if (!b.champ && b.interim && sides.includes(b.interim.slug)) crown(div, b.interim.slug, bt.date);
    if (b.interim && (sides.includes(b.interim.slug) || b.champ === b.interim.slug)) b.interim = null;
  }
  const ORDER = ["Heavyweight", "Light Heavyweight", "Middleweight", "Welterweight", "Lightweight", "Featherweight", "Bantamweight", "Flyweight", "Women's Featherweight", "Women's Bantamweight", "Women's Flyweight", "Women's Strawweight"];
  const divisions = [];
  for (const div of ORDER) {
    const b = belts[div];
    if (!b || !b.lastTitle || daysAgo(b.lastTitle) > BELT_STALE_DAYS) continue;
    const interim = b.interim && (!b.lastTitle || b.interim.since >= b.lastTitle) ? b.interim : null;
    divisions.push({
      division: div,
      slug: b.champ, name: b.champ ? nameOf(b.champ) : null, since: b.since, defenses: b.defenses,
      interim: interim ? { slug: interim.slug, name: nameOf(interim.slug), since: interim.since } : null,
    });
  }
  const reigning = new Set(divisions.map((d) => `${d.slug}|${d.division}`));
  const former = {};
  for (const [slug, divs] of Object.entries(reigns)) {
    const list = ORDER.filter((d) => divs[d] && !reigning.has(`${slug}|${d}`)).map((d) => ({ division: d, reigns: divs[d] }));
    if (list.length) former[slug] = list;
  }
  if (divisions.filter((d) => d.slug).length < 6) throw new Error(`only ${divisions.filter((d) => d.slug).length} champions worked out, expected about eleven`);

  // 5) Write. Fights go newest first as compact rows: [date, game id, opponent, opponent slug, result, method, event].
  const boutsOut = {};
  for (const f of byFighter.values()) boutsOut[f.slug] = [...f.fights].reverse().map((x) => [x.date, x.id, x.opp, x.oppSlug, x.result, x.method, x.event]);
  // Compact rows, because this list is loaded in the browser: [slug, name, division, era, UFC record].
  writeFileSync("src/lib/ufc-fighters.json", JSON.stringify(fighters.map((f) => [f.slug, f.name, f.division, f.era, f.record])));
  writeFileSync("src/lib/ufc-bouts.json", JSON.stringify(boutsOut));
  writeFileSync("src/lib/ufc-champions.json", JSON.stringify({ asOf: newest, divisions, former }, null, 1));
  console.log(`UFC fighters: ${all.length} bouts through ${newest}, ${byFighter.size} fighters (${fighters.length} generated pages, ${fighters.filter((f) => f.era === "Active").length} active) \u2713`);
  console.log(`Champions: ${divisions.map((d) => `${d.division}: ${d.name ?? "vacant"}${d.interim ? ` (interim ${d.interim.name})` : ""}`).join("; ")}`);
} catch (e) {
  console.log(`::warning::UFC fighters build skipped, files left as they were: ${e?.message ?? e}`);
}
