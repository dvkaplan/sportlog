"use client";
import { useEffect, useState } from "react";
import BackLink from "@/components/BackLink";
import PlayerPhoto from "@/components/PlayerPhoto";
import EntityRatingBox from "@/components/EntityRatingBox";
import PlayerStatsGeneric from "@/components/PlayerStatsGeneric";
import Accolades from "@/components/Accolades";
import { EntityHeader } from "@/components/editorial";

type Profile = { name: string; position: string | null; team: string | null; nationality: string | null; born: string | null; height: string | null; headshot: string | null };

export default function SoccerPlayerPage({ espnId, id }: { espnId: string; id: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const j = await fetch(`/api/soccer-stats?id=${espnId}`).then((r) => r.json());
        if (j?.error || !j?.profile) { setFailed(true); return; }
        setProfile(j.profile);
      } catch { setFailed(true); }
    })();
  }, [espnId]);
  if (failed) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Player not found.</main>;
  if (!profile) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Loading…</main>;
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <BackLink />
        <EntityHeader
          kicker="Player, Soccer"
          title={profile.name}
          image={<PlayerPhoto src={profile.headshot} name={profile.name} />}
          lines={[
            [profile.position, profile.team, profile.nationality].filter(Boolean).join(", ") || null,
            [profile.born ? `Born ${profile.born}` : null, profile.height].filter(Boolean).join(", ") || null,
          ]}
        />
        <EntityRatingBox entityType="player" entityId={id} entityName={profile.name} />
        <PlayerStatsGeneric endpoint="/api/soccer-stats" query={`id=${espnId}`} />
        <Accolades name={profile.name} sport="soccer" />
      </div>
    </main>
  );
}