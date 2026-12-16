import champions from "@/lib/ufc-champions.json";
import { REIGNING, TITLES } from "@/lib/fighter-extras";
import type { Fighter } from "@/lib/fighters";

// Who holds a belt, and how to say it. UFC belts come from ufc-champions.json, which the nightly
// job rebuilds from the title fights. Boxing belts are the hand-written list in fighter-extras.
type Division = { division: string; slug: string | null; name: string | null; since: string | null; defenses: number; interim: { slug: string; name: string; since: string } | null };
const DATA = champions as { asOf: string; divisions: Division[]; former: Record<string, { division: string; reigns: number }[]> };

export const UFC_CHAMPIONS = DATA.divisions;
export const UFC_CHAMPIONS_AS_OF = DATA.asOf;

const list = (parts: string[]) => (parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`);

export function titleInfo(f: Pick<Fighter, "slug" | "sport" | "champion">): { reigning: boolean; line: string | null; tag: "Champion" | "Former champion" | null } {
  if (f.sport !== "mma") {
    const reigning = REIGNING.has(f.slug);
    return { reigning, line: TITLES[f.slug] ?? null, tag: reigning ? "Champion" : f.champion ? "Former champion" : null };
  }
  const held = DATA.divisions.filter((d) => d.slug === f.slug).map((d) => d.division);
  const interim = DATA.divisions.filter((d) => d.interim?.slug === f.slug).map((d) => d.division);
  const former = DATA.former[f.slug] ?? [];
  const parts: string[] = [];
  if (held.length) parts.push(`UFC ${list(held)} Champion`);
  if (interim.length) parts.push(`${parts.length ? "interim" : "Interim"} UFC ${list(interim)} Champion`);
  if (former.length) parts.push(`${parts.length ? "former" : "Former UFC"} ${list(former.map((x) => `${x.division}${x.reigns > 1 ? ` (${x.reigns}\u00d7)` : ""}`))} Champion`);
  const reigning = held.length > 0 || interim.length > 0;
  // People who never held a UFC belt can still have a hand-written line (PRIDE, Strikeforce and so on).
  const line = parts.length ? parts.join(", ") : TITLES[f.slug] ?? null;
  return { reigning, line, tag: reigning ? "Champion" : former.length || f.champion ? "Former champion" : null };
}
