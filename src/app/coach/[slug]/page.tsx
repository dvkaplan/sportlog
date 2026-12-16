"use client";
import { use, useEffect, useState } from "react";
import { tidy } from "@/lib/tidy";
import { useRouter } from "next/navigation";
import Link from "next/link";
import staffData from "@/lib/team-staff.json";
import coachMediaData from "@/lib/coach-media.json";
import coachUniverseData from "@/lib/coach-universe.json";
import teamsData from "@/lib/teams.json";
import { coachTitle } from "@/lib/labels";
import { supabase } from "@/lib/supabase";
import FollowButton from "@/components/FollowButton";
import BackLink from "@/components/BackLink";
import EntityRatingBox from "@/components/EntityRatingBox";
import CoachHistory from "@/components/CoachHistory";
import Accolades from "@/components/Accolades";
import Bio from "@/components/Bio";
import { EntityHeader, quiet } from "@/components/editorial";

type Staff = { headCoach: string | null };
type Team = { idTeam: string; strTeam: string; strSport: string | null; strBadge: string | null };
type CoachM = { name: string; photo: string | null; bio: string | null };

const personSlug = (n: string) =>
  (n ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function CoachPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const STAFF = staffData as Record<string, Staff>;
  const MEDIA = coachMediaData as Record<string, CoachM>;
  const TEAMS = teamsData as Team[];
  const [playerLink, setPlayerLink] = useState<string | null>(null);
    const router = useRouter();

  const media = MEDIA[slug] ?? null;
  const teams = TEAMS.filter((t) => STAFF[t.idTeam]?.headCoach && personSlug(STAFF[t.idTeam].headCoach!) === slug);
    const UNIV = coachUniverseData as Record<string, { name: string; wiki: string; leagues: string[] }>;
  const name = media?.name ?? teams.map((t) => STAFF[t.idTeam].headCoach).find(Boolean) ?? UNIV[slug]?.name ?? null;
  const [wikiBio, setWikiBio] = useState<{ bio: string | null; photo: string | null } | null>(null);
  useEffect(() => {
    if (media || !UNIV[slug]?.wiki) return;
    fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(UNIV[slug].wiki)}`)
      .then((r) => r.json())
      .then((j) => setWikiBio({ bio: j?.extract ?? null, photo: j?.thumbnail?.source ?? null }))
      .catch(() => {});
  }, [slug, media]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (name) supabase.rpc("bump_click", { t: "coach", i: slug }).then(() => {});
  }, [name, slug]);
    useEffect(() => {
    if (!name) return;
    (async () => {
      try {
        const d = await fetch(`/api/sportsdb?mode=findteams&q=${encodeURIComponent(name)}`).then((r) => r.json());
        const hit = (d?.players ?? []).find((p: { strPlayer: string; idPlayer: string }) => p.strPlayer.toLowerCase() === name.toLowerCase());
                if (hit) { setPlayerLink(`/player/${hit.idPlayer}`); router.replace(`/player/${hit.idPlayer}`); }
      } catch { /* no player page */ }
    })();
  }, [name]);

  if (!name) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Coach not found.</main>;
  const bio = tidy(media?.bio ?? wikiBio?.bio);
  const photo = media?.photo ?? wikiBio?.photo ?? null;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <BackLink />
        <EntityHeader
          kicker={teams[0] ? coachTitle(teams[0].strSport) : "Coach"}
          title={name}
          actions={<FollowButton entityType="coach" entityId={slug} entityName={name} />}
          image={photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-24 w-24 shrink-0 object-cover object-top sm:h-28 sm:w-28" />
          ) : (
            <div className="h-24 w-24 shrink-0 bg-zinc-900 sm:h-28 sm:w-28" />
          )}
        >
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
            {teams.map((t) => (
              <Link key={t.idTeam} href={`/team/${t.idTeam}`} className="inline-flex items-center gap-2 text-sm text-zinc-200 underline decoration-zinc-600 underline-offset-4 transition hover:text-accent hover:decoration-accent">
                {t.strBadge && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.strBadge} alt="" className="h-5 w-5 object-contain" />
                )}
                {t.strTeam}
              </Link>
            ))}
            {playerLink && <Link href={playerLink} className={quiet}>Playing career</Link>}
          </div>
        </EntityHeader>
        <Bio text={bio} lines={6} credit="Bio and photo via Wikipedia, CC BY-SA" />
        <EntityRatingBox entityType="coach" entityId={slug} entityName={name} />
        <CoachHistory name={name} />
        <Accolades name={name} sport={teams[0]?.strSport === "American Football" ? "football" : teams[0]?.strSport === "Baseball" ? "baseball" : teams[0]?.strSport === "Ice Hockey" ? "hockey" : teams[0]?.strSport === "Soccer" ? "soccer" : "basketball"} />
      </div>
    </main>
  );
}
