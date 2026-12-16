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
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100">
        <div className="mx-auto max-w-3xl px-6 py-12">
          <BackLink />
          <div className="mt-6 flex items-start gap-6">
                       <PlayerPhoto src={gen.league === "NBA" ? `https://cdn.nba.com/headshots/nba/latest/1040x760/${gen.nbaId}.png` : gen.league === "MLB" ? `https://img.mlbstatic.com/mlb-photos/image/upload/w_426,q_auto:best/v1/people/${gen.mlbId}/headshot/67/current` : gen.league === "NHL" ? `https://assets.nhle.com/mugs/nhl/latest/${gen.nhlId}.png` : null} sport={gen.league === "NFL" ? "American Football" : gen.league === "MLB" ? "Baseball" : gen.league === "NHL" ? "Ice Hockey" : "Basketball"} name={gen.name} />
            <div>
              <h1 className="text-3xl font-bold">{gen.name}</h1>
              <p className="mt-1 text-sm text-zinc-400">{gen.league ?? "NBA"}{gen.first && gen.last ? `, ${gen.first} to ${gen.last}` : ""}</p>
              <p className="mt-1 text-sm text-zinc-500">{[gen.games > 0 ? `${gen.games} games in SPORTLOG records` : null, gen.teams.slice(0, 6).join(", ")].filter(Boolean).join(", ")}</p>
              <p className="mt-4 text-xs text-zinc-600">Page generated from SPORTLOG records.</p>
            </div>
          </div>
                    <Accolades name={gen.name} sport={gen.league === "NBA" ? "basketball" : gen.league === "NFL" ? "football" : gen.league === "MLB" ? "baseball" : "hockey"} />
                    <EntityRatingBox entityType="player" entityId={id} entityName={gen.name} />
                            {gen.league === "NBA" && <PlayerStatsGeneric endpoint="/api/nba-stats" query={`name=${encodeURIComponent(gen.name)}`} />}
                             {gen.league === "MLB" && <PlayerStatsGeneric endpoint="/api/mlb-stats" query={`name=${encodeURIComponent(gen.name)}`} />}
          {gen.league === "NHL" && <PlayerStatsGeneric endpoint="/api/nhl-stats" query={`name=${encodeURIComponent(gen.name)}`} />}
                    {gen.league === "NFL" && <PlayerStatsGeneric endpoint="/api/nfl-stats" query={`name=${encodeURIComponent(gen.name)}`} />}
        </div>
      </main>
    );
  }
  
  const [player, setPlayer] = useState<Player | null>(null);
  const [expanded, setExpanded] = useState(false);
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

  if (failed) return <main className="p-10 text-zinc-100">Player not found.</main>;
  if (!player) return <main className="p-10 text-zinc-100">Loading…</main>;

  const photo = player.strCutout ?? player.strThumb ?? null;
  const desc = tidy(player.strDescriptionEN);

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 py-12">
        <BackLink />
        <div className="mt-6 flex items-center gap-6">
                    <PlayerPhoto src={photo} sport={player.strSport} name={player.strPlayer} />
          <div>
           <div className="flex items-center gap-4">
              <h1 className="text-3xl font-bold">{player.strPlayer}</h1>
              <FollowButton entityType="player" entityId={player.idPlayer} entityName={player.strPlayer} />
                            {COACH_SLUGS.has(coachSlugOf(player.strPlayer)) && (
                <Link href={`/coach/${coachSlugOf(player.strPlayer)}`} className="rounded-full border border-accent/40 bg-accent/5 px-3 py-1 text-xs text-accent transition hover:border-accent">Coach page</Link>
              )}
            </div>
            <p className="mt-1 text-sm text-zinc-400">
             {[labelPosition(player.strPosition, player.strSport), cleanTeamLabel(player.strTeam), player.strNationality].filter(Boolean).join(", ")}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              {player.dateBorn ? `Born ${player.dateBorn}` : ""}
              {player.strHeight ? `, ${player.strHeight}` : ""}
              {player.strWeight ? `, ${player.strWeight}` : ""}
            </p>
          </div>
        </div>

        {desc && (
          <div className="mt-6">
            <p className={`text-sm leading-relaxed text-zinc-300 ${expanded ? "" : "line-clamp-5"}`}>{desc}</p>
            {desc.length > 350 && (
              <button onClick={() => setExpanded(!expanded)} className="mt-2 text-sm text-accent hover:underline">
                {expanded ? "Show less" : "Read more…"}
              </button>
            )}
          </div>
        )}
                <EntityRatingBox entityType="player" entityId={player.idPlayer} entityName={player.strPlayer} />
                                {player.strSport === "Basketball" && <PlayerStatsGeneric endpoint="/api/nba-stats" query={`name=${encodeURIComponent(player.strPlayer)}${espnId ? `&espn=${espnId}` : ""}`} />}
                                        {player.strSport === "American Football" && <PlayerStatsGeneric endpoint="/api/nfl-stats" query={`name=${encodeURIComponent(player.strPlayer)}${espnId ? `&id=${espnId}` : ""}`} />}
                                        {player.strSport === "Baseball" && <PlayerStatsGeneric endpoint="/api/mlb-stats" query={`name=${encodeURIComponent(player.strPlayer)}`} />}
        {player.strSport === "Ice Hockey" && <PlayerStatsGeneric endpoint="/api/nhl-stats" query={`name=${encodeURIComponent(player.strPlayer)}`} />}
                        {player.strSport === "Soccer" && <PlayerStatsGeneric endpoint="/api/soccer-stats" query={`name=${encodeURIComponent(player.strPlayer)}`} />}
                                        {(COACH_SLUGS.has(coachSlugOf(player.strPlayer)) || /coach|manager/i.test(player.strPosition ?? "") || COACH_UNIV.has(coachSlugOf(player.strPlayer))) && <CoachHistory name={player.strPlayer} />}
                                <Accolades name={player.strPlayer} sport={player.strSport === "Basketball" ? "basketball" : player.strSport === "American Football" ? "football" : player.strSport === "Baseball" ? "baseball" : player.strSport === "Ice Hockey" ? "hockey" : "soccer"} />
      </div>
    </main>
  );
}