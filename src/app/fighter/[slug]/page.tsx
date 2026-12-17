"use client";
import { use, useEffect, useState } from "react";
import { tidy } from "@/lib/tidy";
import Link from "next/link";
import { getFighter, GAMES } from "@/lib/data-fighters-bridge";
import { titleInfo } from "@/lib/champions";
import media from "@/lib/fighter-media.json";
import histories from "@/lib/fight-histories.json";
import { supabase } from "@/lib/supabase";
import FollowButton from "@/components/FollowButton";
import BackLink from "@/components/BackLink";
import EntityRatingBox from "@/components/EntityRatingBox";
import Bio from "@/components/Bio";
import { EntityHeader, SectionTitle, RuledLink, FanLists, display, meta, quiet } from "@/components/editorial";
import { useRouter } from "next/navigation";
import { ALL_FIGHTERS } from "@/lib/all-fighters";
import { OPPONENT_ALIASES } from "@/lib/fighter-extras";
import { fightMethod } from "@/lib/fight-text";

type Media = Record<string, { idPlayer: string | null; photo: string | null; bio: string | null }>;
type Fight = { result: string; record: string; opponent: string; method: string; event: string; date: string; gameId?: string; oppSlug?: string };
type UfcBout = { date: string; id: string; opponent: string; oppSlug: string; result: string; method: string; event: string };
const stamp = (d: string) => { const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T12:00:00Z` : `${d} UTC`); return Number.isNaN(t) ? 0 : t; };
const prettyDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
type Tally = { w: number; l: number; d: number; nc: number };
const readRecord = (r: string): Tally | null => {
  const m = (r ?? "").match(/(\d+)\s*[\u2013-]\s*(\d+)(?:\s*[\u2013-]\s*(\d+))?(?:\s*\((\d+)(?:\s*NC)?\))?/);
  return m ? { w: +m[1], l: +m[2], d: +(m[3] ?? 0), nc: +(m[4] ?? 0) } : null;
};
// Wikipedia writes no contests as "14\u20132 (1)"; `short` keeps new rows in that same style.
const showRecord = (t: Tally, short = false) => `${t.w}\u2013${t.l}${t.d ? `\u2013${t.d}` : ""}${t.nc ? ` (${t.nc}${short ? "" : " NC"})` : ""}`;
const add = (t: Tally, result: string): Tally => ({ w: t.w + (result === "W" ? 1 : 0), l: t.l + (result === "L" ? 1 : 0), d: t.d + (result === "D" ? 1 : 0), nc: t.nc + (result === "NC" ? 1 : 0) });
const MEDIA = media as Media;
const HIST = histories as Record<string, Fight[]>;
const slugifyName = (n: string) =>
  n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const dateSlug = (d: string) => slugifyName(d).slice(0, 24) || "nd";
const norm = (n: string) => n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const NAME_TO_SLUG: Record<string, string> = Object.fromEntries(
  ALL_FIGHTERS.map((f) => [norm(f.name), f.slug])
);
const HAS_PAGE = new Set(ALL_FIGHTERS.map((f) => f.slug));
Object.assign(NAME_TO_SLUG, OPPONENT_ALIASES);

export default function FighterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const fighter = getFighter(slug);
  const [fanLists, setFanLists] = useState<{ list_id: string; position: number; title: string }[]>([]);
  const [showAllFights, setShowAllFights] = useState(false);
  const [ufc, setUfc] = useState<UfcBout[]>([]);
  const [espnPhoto, setEspnPhoto] = useState<string | null>(null);
  const [espnFailed, setEspnFailed] = useState(false);
  useEffect(() => {
    let live = true;
    fetch(`/api/fighter?slug=${encodeURIComponent(slug)}`).then((r) => r.json())
      .then((j) => { if (live) { setUfc(j?.bouts ?? []); setEspnPhoto(j?.photo ?? null); } })
      .catch(() => {});
    return () => { live = false; };
  }, [slug]);
  const router = useRouter();

  useEffect(() => {
    if (!fighter) return;
    supabase.rpc("bump_click", { t: "fighter", i: fighter.slug }).then(({ error }) => {
      if (error) console.error("bump_click failed:", error.message);
    });
  }, [fighter]);

  useEffect(() => {
    if (!fighter) return;
    (async () => {
      const { data } = await supabase
        .from("list_items")
        .select("list_id, position, lists!inner(id, title, is_public)")
        .eq("lists.is_public", true)
        .ilike("label", `%${fighter.name}%`);
      setFanLists(
        (data ?? []).map((r) => {
          const l = r.lists as unknown as { id: string; title: string };
          return { list_id: l.id, position: r.position, title: l.title };
        })
      );
    })();
  }, [fighter]);

  if (!fighter) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Fighter not found.</main>;

  const m = MEDIA[fighter.slug] ?? { photo: null, bio: null, idPlayer: null };
  // ESPN's photo is tied to the exact fighter on UFC cards. Use it when there is no photo, or when the
  // stored one came from a Wikipedia name search, which sometimes found a different person.
  const preferEspn = !!espnPhoto && !espnFailed && (!m.photo || /wikimedia\.org/i.test(m.photo));
  const photo = preferEspn ? espnPhoto : m.photo;
  const title = titleInfo(fighter);
  const bio = tidy(m.bio);

  // The long career record comes from Wikipedia and is only as new as its last import. UFC fights
  // arrive every night, so any UFC fight newer than that record is added on top of it.
  const hist = HIST[fighter.slug] ?? [];
  const ufcOnly = hist.length === 0;
  const newestHist = hist.reduce((mx, f) => Math.max(mx, stamp(f.date)), 0);
  const fresh = ufc.filter((b) => ufcOnly || stamp(b.date) > newestHist + 3 * 86400000);
  let tally: Tally = ufcOnly ? { w: 0, l: 0, d: 0, nc: 0 } : readRecord(hist[0]?.record ?? "") ?? hist.reduce((t, f) => add(t, f.result), { w: 0, l: 0, d: 0, nc: 0 });
  const added: Fight[] = [...fresh].reverse().map((b) => {
    tally = add(tally, b.result);
    return { result: b.result, record: showRecord(tally, !ufcOnly), opponent: b.opponent, method: b.method, event: b.event, date: prettyDate(b.date), gameId: b.id, oppSlug: b.oppSlug };
  }).reverse();
  const fights: Fight[] = [...added, ...hist];
  const record = fights.length > 0 ? fights[0].record || showRecord(fights.reduce((t, f) => add(t, f.result), { w: 0, l: 0, d: 0, nc: 0 })) : fighter.record ?? "";
  const ufcTally = ufc.reduce((t, b) => add(t, b.result), { w: 0, l: 0, d: 0, nc: 0 });
  const shownFights = showAllFights ? fights : fights.slice(0, 10);
  const lastName = fighter.name.split(" ").slice(-1)[0].toLowerCase();
  const iconicFights = GAMES.filter(
    (g) => (g.sportSlug === "boxing" || g.sportSlug === "mma") && g.title.toLowerCase().includes(lastName)
  );
  const opponentSlug = (f: Fight) => (f.oppSlug && HAS_PAGE.has(f.oppSlug) ? f.oppSlug : NAME_TO_SLUG[norm(f.opponent)] ?? null);

  const fightHref = (f: Fight) => f.gameId ? `/game/${f.gameId}` : `/game/fight-${[slugifyName(fighter.name), slugifyName(f.opponent)].sort().join("-vs-")}-${dateSlug(f.date)}`;
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <BackLink fallback="/search" />
        <EntityHeader
          kicker={`Fighter, ${fighter.sport === "boxing" ? "Boxing" : "MMA"}`}
          title={fighter.name}
          actions={<FollowButton entityType="fighter" entityId={fighter.slug} entityName={fighter.name} />}
          image={photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" onError={() => { if (preferEspn) setEspnFailed(true); }} className="h-24 w-24 shrink-0 object-cover object-top sm:h-28 sm:w-28" />
          ) : (
            <div className="h-24 w-24 shrink-0 bg-zinc-900 sm:h-28 sm:w-28" />
          )}
          lines={[
            [fighter.division, fighter.era].filter(Boolean).join(", ") || null,
            [
              record ? (ufcOnly && ufc.length > 0 ? `UFC record ${record}` : record) : null,
              !ufcOnly && ufc.length > 0 ? `UFC ${showRecord(ufcTally)}` : null,
              title.reigning ? "Reigning champion" : null,
            ].filter(Boolean).join(", ") || null,
          ]}
        >
          {title.line && <p className={`mt-2 text-sm ${title.reigning ? "text-accent" : "text-zinc-200"}`}>{title.line}</p>}
        </EntityHeader>

        <p className="mt-6 text-[17px] leading-relaxed text-zinc-200">{tidy(fighter.blurb)}</p>
        <Bio text={bio} credit={(bio || hist.length > 0) ? (
          <>Bio, photo and fight record via{" "}
            <a href={`https://en.wikipedia.org/wiki/${encodeURIComponent(fighter.name)}`} className="underline hover:text-zinc-300" target="_blank" rel="noreferrer">Wikipedia</a>, CC BY-SA</>
        ) : undefined} />

        <EntityRatingBox entityType="fighter" entityId={fighter.slug} entityName={fighter.name} />

        {fights.length > 0 && (
          <section>
            <SectionTitle right={<span className={meta}>{fights.length} fight{fights.length === 1 ? "" : "s"}</span>}>{ufcOnly ? "UFC fight record" : "Fight record"}</SectionTitle>
            {shownFights.map((f, i) => (
              <div key={i} onClick={() => router.push(fightHref(f))}
                className="group flex cursor-pointer items-baseline gap-3 border-b border-zinc-800 py-2.5 text-sm transition hover:bg-zinc-900">
                <span className={`w-6 shrink-0 text-lg leading-none ${f.result === "W" ? "text-accent" : f.result === "L" ? "text-zinc-400" : "text-zinc-200"}`} style={display}>{f.result}</span>
                <span className="w-14 shrink-0 text-xs tabular-nums text-zinc-400">{f.record}</span>
                {/* Phone: how the fight ended goes on a second line under the opponent, so the columns
                    stay lined up. Wider screens: it has its own column. */}
                <div className="min-w-0 flex-1">
                  {opponentSlug(f) ? (
                    <Link href={`/fighter/${opponentSlug(f)}`} onClick={(e) => e.stopPropagation()}
                      className="font-medium text-zinc-100 underline decoration-zinc-700 underline-offset-4 hover:text-accent hover:decoration-accent">
                      {f.opponent}
                    </Link>
                  ) : (
                    <span className="font-medium text-zinc-100 group-hover:text-accent">{f.opponent}</span>
                  )}
                  {f.method && <div className="mt-1 text-xs leading-snug text-zinc-400 sm:hidden">{fightMethod(f.method)}</div>}
                </div>
                <span className="hidden max-w-[32%] truncate text-xs text-zinc-300 sm:block">{fightMethod(f.method)}</span>
                <span className={`hidden w-40 shrink-0 whitespace-nowrap text-right md:block ${meta}`}>{f.date}</span>
              </div>
            ))}
            {fights.length > 10 && (
              <button onClick={() => setShowAllFights(!showAllFights)} className={`mt-4 ${quiet}`}>
                {showAllFights ? "Show less" : `Show full record (${fights.length} fights)`}
              </button>
            )}
            {ufc.length > 0 && <p className="mt-3 text-xs text-zinc-500">UFC fights via ufcstats.com, updated after each card.</p>}
          </section>
        )}

        {iconicFights.length > 0 && (
          <section>
            <SectionTitle>Iconic fights</SectionTitle>
            {iconicFights.map((g) => (
              <RuledLink key={g.id} href={`/game/${g.id}`} title={g.title} sub={[g.date, g.score].filter(Boolean).join(", ")} />
            ))}
          </section>
        )}

        <FanLists title={`Fan lists featuring ${fighter.name.split(" ").slice(-1)[0]}`} hits={fanLists}
          empty={<>Not ranked in any fan list yet. <Link href="/lists/new" className="text-accent hover:underline">Start one</Link> and add this fighter.</>} />
      </div>
    </main>
  );
}
