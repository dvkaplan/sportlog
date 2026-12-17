"use client";
import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import BackLink from "@/components/BackLink";
import BoxScore from "@/components/BoxScore";
import ReviewList from "@/components/Reviews";
import RatingForm from "@/components/RatingForm";
import { explain } from "@/lib/safety";

type FStat = { kd: number; sig: string; sigPct: number; total: string; td: string; sub: number; ctrl: string; head: string; body: string; leg: string; dist: string; clinch: string; ground: string };
type FightMeta = { event: string; weightclass: string; method: string; round: string; time: string; format: string; referee: string; details: string; fighters: { name: string; stats?: FStat }[] };
type Game = { id: string; sportSlug: string; league: string; title: string; date: string; score?: string; blurb?: string };
type HistSide = { name: string; id: string | null; record: string };
type HistInfo = { leagueKey: string; season: string; away: HistSide; home: HistSide; espn: string | null; soccerStats: Record<string, [string, string]> | null; coaches?: { away: { slug: string; name: string }[]; home: { slug: string; name: string }[] } };
type GameResponse = { game: Game; hist?: HistInfo | null; stats: FightMeta | null; eventName: string | null; eventSlug: string | null; chips: { name: string; slug: string | null }[] };
type RatingRow = { id: string; user_id: string; game_id: string; rating: number; review: string | null; updated_at: string };

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
const label = "text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-100";
const niceDate = (d: string) => {
  if (!/^\d{4}-\d{2}-\d{2}/.test(d ?? "")) return d ?? "";
  const t = new Date(`${d.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
};

// Two sides compared stat by stat (fight totals, strike breakdown, soccer match stats).
function Compare({ title, left, right, rows }: { title: string; left: string; right: string; rows: [string, string | number, string | number][] }) {
  return (
    <section className="mt-10">
      <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-4 border-b border-zinc-700 pb-2">
        <span className="truncate text-lg leading-none text-zinc-100" style={display}>{left}</span>
        <span className={label}>{title}</span>
        <span className="truncate text-right text-lg leading-none text-zinc-100" style={display}>{right}</span>
      </div>
      {rows.map(([name, a, b]) => (
        <div key={name} className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-4 border-b border-zinc-800 py-2 text-sm">
          <span className="tabular-nums text-zinc-100">{a}</span>
          <span className="text-[11px] uppercase tracking-[0.12em] text-zinc-400">{name}</span>
          <span className="text-right tabular-nums text-zinc-100">{b}</span>
        </div>
      ))}
    </section>
  );
}

export default function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<GameResponse | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let alive = true;
    setData(null);
    setNotFound(false);
    (async () => {
      try {
        const res = await fetch(`/api/sportsdb?mode=game&id=${encodeURIComponent(id)}`);
        if (!res.ok) { if (alive) setNotFound(true); return; }
        const d = (await res.json()) as GameResponse;
        if (!d?.game) { if (alive) setNotFound(true); return; }
        if (alive) setData(d);
      } catch {
        if (alive) setNotFound(true);
      }
    })();
    return () => { alive = false; };
  }, [id]);

  const gameId = data?.game?.id ?? null;

  const [userId, setUserId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [all, setAll] = useState<RatingRow[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!gameId) return;
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id ?? null;
    setUserId(uid);
    const { data: rows, error } = await supabase
      .from("ratings").select("*").eq("game_id", gameId).order("updated_at", { ascending: false });
    if (error) { setErr("Ratings are not available right now."); return; }
    setAll(rows ?? []);
    const ids = Array.from(new Set((rows ?? []).map((r) => r.user_id)));
    if (ids.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("id, username").in("id", ids);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p) => (map[p.id] = p.username));
      setNames(map);
    }
    const mine = uid ? rows?.find((r) => r.user_id === uid) : null;
    if (mine) { setRating(Number(mine.rating)); setReview(mine.review ?? ""); setSaved(true); }
  }, [gameId]);

  useEffect(() => { load(); }, [load]);

  async function save() {
    if (!userId || !gameId) return;
    setBusy(true);
    setErr(null);
    const { error } = await supabase.from("ratings").upsert(
      { user_id: userId, game_id: gameId, rating, review, updated_at: new Date().toISOString() },
      { onConflict: "user_id,game_id" }
    );
    setBusy(false);
    if (error) { setErr(explain(error, "Your rating did not save. Please try again.")); return; }
    setSaved(true);
    load();
  }

  if (notFound) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Game not found.</main>;
  if (!data) return <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">Loading…</main>;

  const g = data.game;
  const fs = data.stats;
  const isFight = g.id.startsWith("fight-");
  const hist = data.hist ?? null;
  const avg = all.length > 0 ? all.reduce((s, r) => s + Number(r.rating), 0) / all.length : null;
  const reviews = all.filter((r) => r.review && r.review.trim().length > 0);

  const rows: [string, (s: FStat) => string | number][] = [
    ["KD", (s) => s.kd], ["Sig. Strikes", (s) => s.sig], ["Sig. %", (s) => `${s.sigPct}%`],
    ["Total Strikes", (s) => s.total], ["Takedowns", (s) => s.td], ["Sub. Attempts", (s) => s.sub], ["Control", (s) => s.ctrl],
  ];
  const brk: [string, (s: FStat) => string][] = [
    ["Head", (s) => s.head], ["Body", (s) => s.body], ["Leg", (s) => s.leg],
    ["Distance", (s) => s.dist], ["Clinch", (s) => s.clinch], ["Ground", (s) => s.ground],
  ];
  const [fa, fb] = fs?.fighters ?? [];

  // "117–113 (OT)" -> away 117, home 113, note "OT"
  const sc = hist ? (g.score ?? "").match(/^\s*(\d+)\s*[\u2013-]\s*(\d+)\s*(?:\((.+)\))?/) : null;
  const awayPts = sc ? Number(sc[1]) : null, homePts = sc ? Number(sc[2]) : null;
  // Soccer lists the home side first; the American leagues list the visitors first.
  const homeFirst = !!hist && ["epl", "laliga", "bundesliga", "seriea", "ligue1"].includes(hist.leagueKey);
  const teamLine = (where: "Home" | "Away", side: HistSide, pts: number | null, other: number | null, coaches: { slug: string; name: string }[] | undefined) => {
    const won = pts != null && other != null && pts > other;
    const lost = pts != null && other != null && pts < other;
    return (
      <div className="flex items-center justify-between gap-5 border-b border-zinc-800 py-4">
        <div className="min-w-0">
          <div className={`text-3xl leading-tight tracking-tight sm:text-4xl ${lost ? "text-zinc-400" : "text-zinc-100"}`} style={display}>
            {side.id ? <Link href={`/team/${side.id}`} className="transition hover:text-accent">{side.name}</Link> : side.name}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] uppercase tracking-[0.12em] text-zinc-400">
            <span className="text-zinc-300">{where}</span>
            {side.record && /[1-9]/.test(side.record) && <span>{side.record} before this game</span>}
            {coaches && coaches.length > 0 && (
              <span>
                Coach{" "}
                {coaches.map((c, k) => <span key={c.slug}>{k > 0 && ", "}<Link href={`/coach/${c.slug}`} className="text-zinc-200 transition hover:text-accent">{c.name}</Link></span>)}
              </span>
            )}
          </div>
        </div>
        {pts != null && <span className={`shrink-0 text-5xl leading-none tabular-nums sm:text-6xl ${won ? "text-accent" : lost ? "text-zinc-400" : "text-zinc-100"}`} style={display}>{pts}</span>}
      </div>
    );
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <BackLink />

        {hist ? (
          <header className="mt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-zinc-700 pb-3">
              <Link href={`/seasons/${hist.leagueKey}/${hist.season}`} className={`${label} transition hover:text-accent`}>{g.league} {hist.season} season</Link>
              <span className="text-[11px] uppercase tracking-[0.12em] text-zinc-300">{[niceDate(g.date), sc ? (sc[3] ? `Final, ${sc[3]}` : "Final") : "Not played yet"].filter(Boolean).join(", ")}</span>
            </div>
            {homeFirst && teamLine("Home", hist.home, homePts, awayPts, hist.coaches?.home)}
            {teamLine("Away", hist.away, awayPts, homePts, hist.coaches?.away)}
            {!homeFirst && teamLine("Home", hist.home, homePts, awayPts, hist.coaches?.home)}
          </header>
        ) : (
          <header className="mt-6 border-b border-zinc-700 pb-6">
            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
              <span className={label}>{isFight ? "Fight" : g.league}</span>
              {isFight && data.eventName && (
                data.eventSlug
                  ? <Link href={`/event/${data.eventSlug}`} className="text-[11px] uppercase tracking-[0.15em] text-accent transition hover:text-zinc-100">{data.eventName}</Link>
                  : <span className="text-[11px] uppercase tracking-[0.15em] text-zinc-300">{data.eventName}</span>
              )}
            </div>
            <h1 className="mt-3 text-4xl leading-tight tracking-tight sm:text-5xl" style={display}>
              {isFight && data.chips.length === 2
                ? data.chips.map((c, k) => (
                    <span key={c.name}>
                      {k > 0 && <span className="text-zinc-500"> vs </span>}
                      {c.slug ? <Link href={`/fighter/${c.slug}`} className="transition hover:text-accent">{c.name}</Link> : c.name}
                    </span>
                  ))
                : g.title}
            </h1>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs uppercase tracking-[0.12em] text-zinc-300">
              {g.date && <span>{niceDate(g.date)}</span>}
              {g.score && <span className="text-accent">{g.score}</span>}
            </p>
            {!isFight && g.blurb && <p className="mt-4 text-base leading-relaxed text-zinc-300">{g.blurb}</p>}
          </header>
        )}

        <RatingForm signedIn={!!userId} rating={rating} review={review} busy={busy} saved={saved} error={err}
          onRating={(n) => { setRating(n); setSaved(false); }} onReview={(t) => { setReview(t); setSaved(false); }} onSave={save}
          average={avg} ratings={all.length} reviews={reviews.length} placeholder="Write your review (optional)" flush />

        {isFight && (
          <section className="mt-10">
            <h2 className="border-b border-zinc-700 pb-2 text-2xl leading-none text-zinc-100" style={display}>{fs?.weightclass || "Bout details"}</h2>
            <dl className="grid grid-cols-2 gap-x-8 sm:grid-cols-3">
              {([
                ["Result", fs ? null : g.score || "Not recorded"], ["Method", fs?.method], ["Round", fs?.round], ["Time", fs?.time],
                ["Format", fs?.format], ["Referee", fs?.referee], ["Date", fs ? null : g.date || "Not recorded"],
              ] as [string, string | null | undefined][]).filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="border-b border-zinc-800 py-2.5">
                  <dt className="text-[10px] uppercase tracking-[0.15em] text-zinc-400">{k}</dt>
                  <dd className="mt-0.5 text-sm text-zinc-100">{v}</dd>
                </div>
              ))}
            </dl>
            {fs?.details && <p className="mt-3 text-sm text-zinc-300"><span className="text-zinc-400">Details:</span> {fs.details}</p>}
            {!fs && <p className="mt-3 text-xs text-zinc-500">Round-by-round strike statistics were never recorded for this bout (pre-analytics era or non-UFC promotion).</p>}
          </section>
        )}

        {fs && fa?.stats && fb?.stats && (
          <>
            <Compare title="Totals" left={fa.name} right={fb.name} rows={rows.map(([name, get]) => [name, get(fa.stats!), get(fb.stats!)])} />
            <Compare title="Sig. strikes" left={fa.name} right={fb.name} rows={brk.map(([name, get]) => [name, get(fa.stats!), get(fb.stats!)])} />
          </>
        )}
        {fs && <p className="mt-3 text-xs text-zinc-500">Fight data via ufcstats.com (open community dataset).</p>}

        {hist?.soccerStats && (
          <Compare title="Match stats" left={homeFirst ? hist.home.name : hist.away.name} right={homeFirst ? hist.away.name : hist.home.name}
            rows={Object.entries({ shots: "Shots", sot: "On target", corners: "Corners", fouls: "Fouls", yellow: "Yellow cards", red: "Red cards" })
              .filter(([k]) => hist.soccerStats?.[k])
              .map(([k, name]) => [name, hist.soccerStats![k][homeFirst ? 1 : 0], hist.soccerStats![k][homeFirst ? 0 : 1]])} />
        )}

        {hist && <BoxScore id={g.id} espn={hist.espn} awayName={hist.away.name} homeName={hist.home.name} />}

        <ReviewList kind="game" reviews={reviews} names={names} userId={userId} />
      </div>
    </main>
  );
}
