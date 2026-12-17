"use client";
import { use, useEffect, useState } from "react";
import { tidy } from "@/lib/tidy";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import FollowButton from "@/components/FollowButton";
import BackLink from "@/components/BackLink";
import staffData from "@/lib/team-staff.json";
import { labelPosition, coachTitle } from "@/lib/labels";
import Bio from "@/components/Bio";
import { EntityHeader, SectionTitle, RuledLink, FanLists, display, label, meta, quiet } from "@/components/editorial";

type Team = {
  idTeam: string;
  idLeague: string | null;
  strTeam: string;
  strLeague: string | null;
  strStadium: string | null;
  intFormedYear: string | null;
  strDescriptionEN: string | null;
  strBadge?: string | null;
  strTeamBadge?: string | null;
  strSport: string | null;
};
type Event = {
  idEvent: string;
  strEvent: string;
  dateEvent: string;
  intHomeScore: string | null;
  intAwayScore: string | null;
};
// One row of "Recent games" or "Upcoming". `href` is set when Sportlog has a page for the game.
type GameRow = { key: string; title: string; date: string; score: string | null; href?: string };
type OwnGames = { covered: boolean; recent: { id: string; date: string; title: string; score: string }[]; upcoming: { id: string; date: string; title: string }[] };
type Player = { idPlayer: string; strPlayer: string; strPosition: string | null; strCutout?: string | null; strThumb?: string | null };
type TableRow = { idTeam: string; intRank: string; intWin: string; intLoss: string; intDraw: string | null; intPoints: string | null };

export default function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [team, setTeam] = useState<Team | null>(null);
  const [last, setLast] = useState<Event[]>([]);
  const [next, setNext] = useState<Event[]>([]);
  const [own, setOwn] = useState<OwnGames | null>(null); // games from Sportlog's own season files, which have pages
  const [players, setPlayers] = useState<Player[]>([]);
  const [record, setRecord] = useState<TableRow | null>(null);
  const [failed, setFailed] = useState(false);
  const [fanLists, setFanLists] = useState<{ list_id: string; position: number; title: string }[]>([]);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    supabase.rpc("bump_click", { t: "team", i: id }).then(({ error }) => {
      if (error) console.error("bump_click failed:", error.message);
    });
  }, [id]);
  useEffect(() => {
    (async () => {
        
      try {
        const [t, l, n, pl, mine] = await Promise.all([
          fetch(`/api/sportsdb?mode=team&id=${id}`).then((r) => r.json()),
          fetch(`/api/sportsdb?mode=last&id=${id}`).then((r) => r.json()),
          fetch(`/api/sportsdb?mode=next&id=${id}`).then((r) => r.json()),
          fetch(`/api/sportsdb?mode=players&id=${id}`).then((r) => r.json()),
          fetch(`/api/team-games?id=${id}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        ]);
        const tm: Team | null = t?.teams?.[0] ?? null;
        if (!tm) {
          setFailed(true);
          return;
        }
        setTeam(tm);
        setLast(l?.results ?? []);
        setNext(n?.events ?? []);
        setOwn(mine && Array.isArray(mine.recent) && Array.isArray(mine.upcoming) ? mine : null);
        setPlayers(pl?.player ?? []);
        const { data: hits } = await supabase
          .from("list_items")
          .select("list_id, position, lists!inner(id, title, is_public)")
          .eq("lists.is_public", true)
          .eq("entity_id", id)
          .or("entity_type.eq.team,entity_type.is.null");
        setFanLists(
          (hits ?? []).map((r) => {
            const l = r.lists as unknown as { id: string; title: string };
            return { list_id: l.id, position: r.position, title: l.title };
          })
        );

        // Try to find a current-season record: attempt "YYYY-YYYY+1", then "YYYY", then last year's pair
        if (tm.idLeague) {
          const y = new Date().getFullYear();
          const candidates = [`${y - 1}-${y}`, `${y}`, `${y}-${y + 1}`, `${y - 1}`];
          for (const season of candidates) {
            const tb = await fetch(`/api/sportsdb?mode=table&league=${tm.idLeague}&season=${season}`).then((r) => r.json());
            const row = (tb?.table ?? []).find((r2: TableRow) => r2.idTeam === tm.idTeam);
            if (row) {
              setRecord(row);
              break;
            }
          }
        }
      } catch {
        setFailed(true);
      }
    })();
  }, [id]);

  if (failed) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Team not found.</main>;
  if (!team) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Loading…</main>;

  const badge = team.strBadge ?? team.strTeamBadge ?? null;
  const desc = tidy(team.strDescriptionEN);

  type Staff = { fetched?: boolean; headCoach: string | null; owners: string[]; gm: string | null; president: string | null; oc: string | null; dc: string | null };
  const overlay = (staffData as Record<string, Staff>)[team.idTeam];
  const sport = team.strSport ?? "";
  const STAFF_WORDS = ["coach", "manager", "president", "chairman", "owner", "director", "general", "scout", "trainer", "executive", "associate", "coordinator"];
  const isStaff = (pos: string | null) => STAFF_WORDS.some((w) => (pos ?? "").toLowerCase().includes(w));
  const staffPlayers = players.filter((p) => isStaff(p.strPosition));
  const roster = players.filter((p) => !isStaff(p.strPosition));
  const byPosition: Record<string, Player[]> = {};
  for (const p of roster) (byPosition[p.strPosition ?? "Other"] ??= []).push(p);
  const PRIORITY = sport === "American Football" ? ["quarterback", "running back", "wide receiver"] : [];
  const pr = (pos: string) => { const k = PRIORITY.findIndex((x) => pos.toLowerCase().includes(x)); return k === -1 ? 99 : k; };
  const groups = Object.entries(byPosition).sort((a, b) => pr(a[0]) - pr(b[0]) || b[1].length - a[1].length);
  const visibleGroups = showAll ? groups : groups.slice(0, 4);
  const personSlug = (n: string) => n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  // Roster rows sit under their position heading, so only staff rows repeat the role.
  const person = (p: Player, role = false) => (
    <RuledLink key={p.idPlayer} href={`/player/${p.idPlayer}`} title={p.strPlayer} sub={role ? labelPosition(p.strPosition, sport) : undefined} img={p.strCutout ?? p.strThumb ?? null} />
  );
  const staffRow = (role: string, name: string, href?: string) => (
    <div key={role + name} className="flex items-baseline justify-between gap-4 border-b border-zinc-800 py-2.5 text-sm">
      <dt className={meta}>{role}</dt>
      <dd className="min-w-0 text-right font-medium text-zinc-100">
        {href ? <Link href={href} className="underline decoration-zinc-700 underline-offset-4 transition hover:text-accent hover:decoration-accent">{name}</Link> : name}
      </dd>
    </div>
  );
  // Sportlog's own games when it has them (each played game links to its page); otherwise the
  // outside list, which has no pages to link to (leagues without season files, such as MLS).
  const fromOutside = (e: Event, scores: boolean): GameRow => ({
    key: e.idEvent, title: e.strEvent, date: e.dateEvent,
    score: scores && e.intHomeScore != null && e.intAwayScore != null ? `${e.intHomeScore}–${e.intAwayScore}` : null,
  });
  const recentRows: GameRow[] = own?.recent.length
    ? own.recent.map((g) => ({ key: g.id, title: g.title, date: g.date, score: g.score, href: `/game/${g.id}` }))
    : last.map((e) => fromOutside(e, true));
  const upcomingRows: GameRow[] = own?.upcoming.length
    ? own.upcoming.map((g) => ({ key: g.id, title: g.title, date: g.date, score: null }))
    : next.map((e) => fromOutside(e, false));
  const gameRow = (g: GameRow) => {
    const inner = (
      <>
        <div className="min-w-0">
          <div className={`truncate text-sm font-medium text-zinc-100 ${g.href ? "group-hover:text-accent" : ""}`}>{g.title}</div>
          <div className={`mt-0.5 ${meta}`}>{g.date}</div>
        </div>
        {g.score && <span className="shrink-0 text-lg leading-none tabular-nums text-zinc-100" style={display}>{g.score}</span>}
      </>
    );
    const row = "flex items-baseline justify-between gap-4 border-b border-zinc-800 py-2.5";
    return g.href
      ? <Link key={g.key} href={g.href} className={`group ${row} transition hover:bg-zinc-900`}>{inner}</Link>
      : <div key={g.key} className={row}>{inner}</div>;
  };
  const games = (title: string, list: GameRow[], empty: string) => (
    <div>
      <h2 className={`border-b border-zinc-700 pb-2 ${label}`}>{title}</h2>
      {list.map(gameRow)}
      {list.length === 0 && <p className="py-4 text-sm text-zinc-400">{empty}</p>}
    </div>
  );

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <BackLink />
        <EntityHeader
          kicker={["Team", team.strLeague].filter(Boolean).join(", ")}
          title={team.strTeam}
          actions={<FollowButton entityType="team" entityId={team.idTeam} entityName={team.strTeam} />}
          image={badge ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={badge} alt="" className="h-20 w-20 shrink-0 object-contain sm:h-24 sm:w-24" />
          ) : undefined}
          lines={[[team.strStadium, team.intFormedYear ? `Est. ${team.intFormedYear}` : null].filter(Boolean).join(", ") || null]}
        >
          {record && (
            <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
              <span className="text-3xl leading-none tabular-nums text-accent" style={display}>
                {record.intWin}–{record.intLoss}{record.intDraw && record.intDraw !== "0" ? `–${record.intDraw}` : ""}
              </span>
              <span className={meta}>No. {record.intRank} in the league table this season</span>
            </p>
          )}
        </EntityHeader>

        <Bio text={desc} lines={4} />

        <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {games("Recent games", recentRows, "No recent games on record.")}
          {games("Upcoming", upcomingRows, "Nothing scheduled.")}
        </div>

        <SectionTitle right={roster.length > 0 ? <span className={meta}>{roster.length} players</span> : undefined}>Roster</SectionTitle>
        {roster.length === 0 && <p className="py-4 text-sm text-zinc-400">No roster on record for this team yet.</p>}
        {visibleGroups.map(([pos, ps]) => (
          <div key={pos} className="mt-6">
            <h3 className={`border-b border-zinc-800 pb-2 ${label}`}>{labelPosition(pos, sport)}</h3>
            <div className="grid gap-x-8 sm:grid-cols-2">{ps.map((p) => person(p))}</div>
          </div>
        ))}
        {groups.length > 4 && (
          <button onClick={() => setShowAll(!showAll)} className={`mt-5 ${quiet}`}>
            {showAll ? "Show less" : `Show full roster (${roster.length} players)`}
          </button>
        )}

        <SectionTitle>Coaching and front office</SectionTitle>
        {overlay?.fetched ? (
          <dl className="grid gap-x-10 sm:grid-cols-2">
            {overlay.headCoach && staffRow(coachTitle(sport), overlay.headCoach, `/coach/${personSlug(overlay.headCoach)}`)}
            {overlay.oc && staffRow("Offensive Coordinator", overlay.oc)}
            {overlay.dc && staffRow("Defensive Coordinator", overlay.dc)}
            {overlay.gm && staffRow("General Manager", overlay.gm)}
            {overlay.president && staffRow("President", overlay.president)}
            {overlay.owners.map((o) => staffRow("Owner", o))}
          </dl>
        ) : staffPlayers.length > 0 ? (
          <div className="grid gap-x-8 sm:grid-cols-2">{staffPlayers.map((p) => person(p, true))}</div>
        ) : (
          <p className="py-4 text-sm text-zinc-400">No staff on record for this team yet.</p>
        )}
        {overlay?.fetched && <p className="mt-3 text-xs text-zinc-500">Staff via Wikipedia, CC BY-SA.</p>}

        <FanLists title="Fan lists featuring this team" hits={fanLists}
          empty={<>No fan lists rank this team yet. <Link href="/lists/new" className="text-accent hover:underline">Start one</Link> and add this team.</>} />
      </div>
    </main>
  );
}
