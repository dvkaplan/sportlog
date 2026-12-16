"use client";
import { use, useEffect, useState } from "react";
import { tidy } from "@/lib/tidy";
import Link from "next/link";
import FollowButton from "@/components/FollowButton";
import { cleanTeamLabel, labelPosition } from "@/lib/labels";
import BackLink from "@/components/BackLink";
import EntityRatingBox from "@/components/EntityRatingBox";
import PlayerStatsGeneric from "@/components/PlayerStatsGeneric";
import PlayerPhoto from "@/components/PlayerPhoto";
import SoccerPlayerPage from "@/components/SoccerPlayerPage";
import Accolades from "@/components/Accolades";
import Bio from "@/components/Bio";
import { EntityHeader, quiet } from "@/components/editorial";
import { supabase } from "@/lib/supabase";
import missingPlayers from "@/lib/nba-missing-players.json";
import nflMissingPlayers from "@/lib/nfl-missing-players.json";
import mlbMissingPlayers from "@/lib/mlb-missing-players.json";
import nhlMissingPlayers from "@/lib/nhl-missing-players.json";
import coachMediaData from "@/lib/coach-media.json";
import CoachHistory from "@/components/CoachHistory";
const coachSlugOf = (n: string) => (n ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const COACH_SLUGS = new Set(Object.keys(coachMediaData as Record<string, unknown>));
import coachUniverseData from "@/lib/coach-universe.json";
const COACH_UNIV = new Set(Object.keys(coachUniverseData as Record<string, unknown>));

type Player = {
  idPlayer: string;
  strPlayer: string;
  strTeam: string | null;
  idTeam: string | null;
  strSport: string | null;
  strPosition: string | null;
  strNationality: string | null;
  dateBorn: string | null;
  strHeight: string | null;
  strWeight: string | null;
  strDescriptionEN: string | null;
  strCutout: string | null;
  strThumb: string | null;
};
type MissingP = { nbaId?: string | null; nflId?: string | null; mlbId?: string | null; nhlId?: string | null; name: string; first: string; last: string; games: number; teams: string[]; league?: string };
const GENERATED: Record<string, MissingP> = {
  ...Object.fromEntries((missingPlayers as MissingP[]).filter((m) => m.nbaId).map((m) => [`nba-${m.nbaId}`, { ...m, league: "NBA" }])),
  ...Object.fromEntries((nflMissingPlayers as MissingP[]).filter((m) => m.nflId).map((m) => [`nfl-${m.nflId}`, { ...m, league: "NFL" }])),
  ...Object.fromEntries((mlbMissingPlayers as MissingP[]).filter((m) => m.mlbId).map((m) => [`mlb-${m.mlbId}`, { ...m, league: "MLB" }])),
  ...Object.fromEntries((nhlMissingPlayers as MissingP[]).filter((m) => m.nhlId).map((m) => [`nhl-${m.nhlId}`, { ...m, league: "NHL" }])),
};

export default function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const gen = GENERATED[id];
    if (id.startsWith("soc-")) return <SoccerPlayerPage espnId={id.slice(4)} id={id} />;
 if (gen) {
    const genSport = gen.league === "NFL" ? "football" : gen.league === "MLB" ? "baseball" : gen.league === "NHL" ? "hockey" : "basketball";
    const genPhoto = gen.league === "NBA" ? `https://cdn.nba.com/headshots/nba/latest/1040x760/${gen.nbaId}.png` : gen.league === "MLB" ? `https://img.mlbstatic.com/mlb-photos/image/upload/w_426,q_auto:best/v1/people/${gen.mlbId}/headshot/67/current` : gen.league === "NHL" ? `https://assets.nhle.com/mugs/nhl/latest/${gen.nhlId}.png` : null;
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100">
        <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
          <BackLink />
          <EntityHeader
            kicker={`Player, ${gen.league ?? "NBA"}`}
            title={gen.name}
            image={<PlayerPhoto src={genPhoto} name={gen.name} />}
            lines={[
              gen.first && gen.last ? `${gen.first} to ${gen.last}` : null,
              gen.teams.slice(0, 6).join(", ") || null,
              gen.games > 0 ? `${gen.games} games in Sportlog records` : null,
            ]}
          />
          <EntityRatingBox entityType="player" entityId={id} entityName={gen.name} />
          <PlayerStatsGeneric endpoint={`/api/${(gen.league ?? "NBA").toLowerCase()}-stats`} query={`name=${encodeURIComponent(gen.name)}`} />
          <Accolades name={gen.name} sport={genSport} />
        </div>
      </main>
    );
  }
  
  const [player, setPlayer] = useState<Player | null>(null);
  const [failed, setFailed] = useState(false);
     const [espnId, setEspnId] = useState<string | null>(null);
useEffect(() => {
    supabase.rpc("bump_click", { t: "player", i: id }).then(({ error }) => {
      if (error) console.error("bump_click failed:", error.message);
    });
  }, [id]);
  useEffect(() => {
    (async () => {
      try {
        const data = await fetch(`/api/sportsdb?mode=player&id=${id}`).then((r) => r.json());
        const p = data?.players?.[0] ?? null;
        if (!p) {
          setFailed(true);
          return;
        }
        setPlayer(p);
                        setEspnId(data?.espnId ?? null);
      } catch {
        setFailed(true);
      }
    })();
  }, [id]);

  if (failed) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Player not found.</main>;
  if (!player) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Loading…</main>;

  const photo = player.strCutout ?? player.strThumb ?? null;
  const desc = tidy(player.strDescriptionEN);

  const isCoach = COACH_SLUGS.has(coachSlugOf(player.strPlayer));
  const name = encodeURIComponent(player.strPlayer);
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <BackLink />
        <EntityHeader
          kicker={["Player", player.strSport].filter(Boolean).join(", ")}
          title={player.strPlayer}
          image={<PlayerPhoto src={photo} name={player.strPlayer} />}
          actions={<FollowButton entityType="player" entityId={player.idPlayer} entityName={player.strPlayer} />}
          lines={[
            [labelPosition(player.strPosition, player.strSport), cleanTeamLabel(player.strTeam), player.strNationality].filter(Boolean).join(", ") || null,
            [player.dateBorn ? `Born ${player.dateBorn}` : null, player.strHeight, player.strWeight].filter(Boolean).join(", ") || null,
          ]}
        >
          {isCoach && <div className="mt-3"><Link href={`/coach/${coachSlugOf(player.strPlayer)}`} className={quiet}>Coach page</Link></div>}
        </EntityHeader>
        <Bio text={desc} />
        <EntityRatingBox entityType="player" entityId={player.idPlayer} entityName={player.strPlayer} />
        {player.strSport === "Basketball" && <PlayerStatsGeneric endpoint="/api/nba-stats" query={`name=${name}${espnId ? `&espn=${espnId}` : ""}`} />}
        {player.strSport === "American Football" && <PlayerStatsGeneric endpoint="/api/nfl-stats" query={`name=${name}${espnId ? `&id=${espnId}` : ""}`} />}
        {player.strSport === "Baseball" && <PlayerStatsGeneric endpoint="/api/mlb-stats" query={`name=${name}`} />}
        {player.strSport === "Ice Hockey" && <PlayerStatsGeneric endpoint="/api/nhl-stats" query={`name=${name}`} />}
        {player.strSport === "Soccer" && <PlayerStatsGeneric endpoint="/api/soccer-stats" query={`name=${name}`} />}
        {(isCoach || /coach|manager/i.test(player.strPosition ?? "") || COACH_UNIV.has(coachSlugOf(player.strPlayer))) && <CoachHistory name={player.strPlayer} />}
        <Accolades name={player.strPlayer} sport={player.strSport === "Basketball" ? "basketball" : player.strSport === "American Football" ? "football" : player.strSport === "Baseball" ? "baseball" : player.strSport === "Ice Hockey" ? "hockey" : "soccer"} />
      </div>
    </main>
  );
}
