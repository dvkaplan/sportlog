// One tidy line for how a fight ended, from the fields the fight data carries.
// The data arrives in two styles ("Decision - Unanimous " from ufcstats, "Decision (unanimous)" from
// Wikipedia), often with a trailing space, and `result` usually repeats `method`.
// Also drops leftover Wikipedia footnote marks such as "&#91; 101 &#93;".
const clean = (s?: string | null) => (s ?? "").replace(/&#91;.*?&#93;|\[\d+\]/g, "").replace(/\s+/g, " ").trim();

// "Decision - Unanimous" -> "Decision (unanimous)", "TKO - Doctor's Stoppage" -> "TKO (doctor's stoppage)"
export function fightMethod(method?: string | null) {
  return clean(method).replace(/^(.+?) - (.+)$/, (_, a: string, b: string) => `${a} (${b.toLowerCase()})`);
}

// "Luke Rockhold by Submission (guillotine choke)". A decision with no winner named is a draw.
export function fightResult(result?: string | null, method?: string | null) {
  const r = clean(result);
  const at = r.indexOf(" by ");
  if (at > -1) return `${r.slice(0, at)} by ${fightMethod(r.slice(at + 4))}`;
  const draw = r.match(/^Decision - (\w+)$/i);
  if (draw) return `Draw (${draw[1].toLowerCase()})`;
  if (/^NC\b/.test(r)) return r.replace(/^NC\b/, "No contest");
  if (r) return fightMethod(r);
  return fightMethod(method);
}

export function fightWhen(round?: string | null, time?: string | null) {
  return [clean(round) && `Round ${clean(round)}`, clean(time)].filter(Boolean).join(", ");
}
