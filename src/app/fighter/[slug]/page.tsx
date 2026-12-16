"use client";
import { use, useEffect, useState } from "react";
import { tidy } from "@/lib/tidy";
import Link from "next/link";
import { getFighter, GAMES } from "@/lib/data-fighters-bridge";
import { TITLES, REIGNING } from "@/lib/fighter-extras";
import media from "@/lib/fighter-media.json";
import rosterRecords from "@/lib/roster-records.json";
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

type Media = Record<string, { idPlayer: string | null; photo: string | null; bio: string | null }>;
type Fight = { result: string; record: string; opponent: string; method: string; event: string; date: string };
const MEDIA = media as Media;
const REC = rosterRecords as Record<string, string>;
const HIST = histories as Record<string, Fight[]>;
const slugifyName = (n: string) =>
  n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const dateSlug = (d: string) => slugifyName(d).slice(0, 24) || "nd";
const norm = (n: string) => n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const NAME_TO_SLUG: Record<string, string> = Object.fromEntries(
  ALL_FIGHTERS.map((f) => [norm(f.name), f.slug])
);
Object.assign(NAME_TO_SLUG, OPPONENT_ALIASES);

export default function FighterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const fighter = getFighter(slug);
  const [fanLists, setFanLists] = useState<{ list_id: string; position: number; title: string }[]>([]);
  const [showAllFights, setShowAllFights] = useState(false);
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
  const titles = TITLES[fighter.slug];

  const reigning = REIGNING.has(fighter.slug);
  const bio = tidy(m.bio);
  const fights = HIST[fighter.slug] ?? [];
  const w = fights.filter((f) => f.result === "W").length;
  const l = fights.filter((f) => f.result === "L").length;
  const d = fights.filter((f) => f.result === "D").length;
  const record = fights.length >= 5 ? `${w}–${l}${d ? `–${d}` : ""}` : REC[fighter.slug] ?? fighter.record;
  const shownFights = showAllFights ? fights : fights.slice(0, 10);
  const lastName = fighter.name.split(" ").slice(-1)[0].toLowerCase();
  const iconicFights = GAMES.filter(
    (g) => (g.sportSlug === "boxing" || g.sportSlug === "mma") && g.title.toLowerCase().includes(lastName)
  );

  const fightHref = (f: Fight) => `/game/fight-${[slugifyName(fighter.name), slugifyName(f.opponent)].sort().join("-vs-")}-${dateSlug(f.date)}`;
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <BackLink fallback="/search" />
        <EntityHeader
          kicker={`Fighter, ${fighter.sport === "boxing" ? "Boxing" : "MMA"}`}
          title={fighter.name}
          actions={<FollowButton entityType="fighter" entityId={fighter.slug} entityName={fighter.name} />}
          image={m.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={m.photo} alt="" className="h-24 w-24 shrink-0 object-cover object-top sm:h-28 sm:w-28" />
          ) : (
            <div className="h-24 w-24 shrink-0 bg-zinc-900 sm:h-28 sm:w-28" />
          )}
          lines={[
            [fighter.division, fighter.era].filter(Boolean).join(", ") || null,
            [record, REC[fighter.slug] && REC[fighter.slug] !== record ? `UFC: ${REC[fighter.slug]}` : null, reigning ? "Reigning champion" : null].filter(Boolean).join(", ") || null,
          ]}
        >
          {titles && <p className="mt-2 text-sm text-accent">{titles}</p>}
        </EntityHeader>

        <p className="mt-6 text-[17px] leading-relaxed text-zinc-200">{tidy(fighter.blurb)}</p>
        <Bio text={bio} credit={(bio || fights.length > 0) ? (
          <>Bio, photo and fight record via{" "}
            <a href={`https://en.wikipedia.org/wiki/${encodeURIComponent(fighter.name)}`} className="underline hover:text-zinc-300" target="_blank" rel="noreferrer">Wikipedia</a>, CC BY-SA</>
        ) : undefined} />

        <EntityRatingBox entityType="fighter" entityId={fighter.slug} entityName={fighter.name} />

        {fights.length > 0 && (
          <section>
            <SectionTitle right={<span className={meta}>{fights.length} fights</span>}>Fight record</SectionTitle>
            {shownFights.map((f, i) => (
              <div key={i} onClick={() => router.push(fightHref(f))}
                className="group flex cursor-pointer items-baseline gap-3 border-b border-zinc-800 py-2.5 text-sm transition hover:bg-zinc-900">
                <span className={`w-6 shrink-0 text-lg leading-none ${f.result === "W" ? "text-accent" : f.result === "L" ? "text-zinc-400" : "text-zinc-200"}`} style={display}>{f.result}</span>
                <span className="w-14 shrink-0 text-xs tabular-nums text-zinc-400">{f.record}</span>
                {NAME_TO_SLUG[norm(f.opponent)] ? (
                  <Link href={`/fighter/${NAME_TO_SLUG[norm(f.opponent)]}`} onClick={(e) => e.stopPropagation()}
                    className="min-w-0 flex-1 truncate font-medium text-zinc-100 underline decoration-zinc-700 underline-offset-4 hover:text-accent hover:decoration-accent">
                    {f.opponent}
                  </Link>
                ) : (
                  <span className="min-w-0 flex-1 truncate font-medium text-zinc-100 group-hover:text-accent">{f.opponent}</span>
                )}
                <span className="hidden max-w-[32%] truncate text-xs text-zinc-300 sm:block">{f.method}</span>
                <span className={`hidden w-40 shrink-0 whitespace-nowrap text-right md:block ${meta}`}>{f.date}</span>
              </div>
            ))}
            {fights.length > 10 && (
              <button onClick={() => setShowAllFights(!showAllFights)} className={`mt-4 ${quiet}`}>
                {showAllFights ? "Show less" : `Show full record (${fights.length} fights)`}
              </button>
            )}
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
