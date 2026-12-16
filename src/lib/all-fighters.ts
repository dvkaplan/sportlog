import { FIGHTERS, type Fighter } from "@/lib/fighters";
import generated from "@/lib/ufc-fighters.json";

// The hand-written legends first, then everyone who has fought in the UFC. The second list is
// rebuilt every night by scripts/build-ufc-fighters.mjs, so new fighters get a page on their own.
// It is stored as compact rows: [slug, name, division, era, UFC record].
const fromRow = ([slug, name, division, era, record]: string[]): Fighter => {
  const kind = /weight$/i.test(division) && !/^(catch|open)/i.test(division) ? division.toLowerCase() : "fighter";
  return { slug, name, sport: "mma", division, era, record, ufcOnly: true, blurb: era === "Active" ? `Active UFC ${kind}.` : `UFC ${kind}, ${era}.` };
};
const seen = new Set<string>();
export const ALL_FIGHTERS: Fighter[] = [...FIGHTERS, ...(generated as string[][]).map(fromRow)].filter((f) => {
  if (seen.has(f.slug)) return false;
  seen.add(f.slug);
  return true;
});
const BY_SLUG = new Map(ALL_FIGHTERS.map((f) => [f.slug, f]));

export function getAnyFighter(slug: string) {
  return BY_SLUG.get(slug);
}
