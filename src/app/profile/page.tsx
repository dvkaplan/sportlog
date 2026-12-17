"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getGame } from "@/lib/data";
import { useBlocked } from "@/lib/safety";
import { SectionTitle, RuledLink, display, label, meta, quiet } from "@/components/editorial";

type RatingRow = { game_id: string; rating: number; review: string | null; updated_at: string };
type ListRow = { id: string; title: string; is_public: boolean; created_at: string };
type FollowRow = { entity_type: string; entity_id: string; entity_name: string; is_favorite: boolean };

export default function ProfilePage() {
  const [username, setUsername] = useState<string | null>(null);
  const [ratings, setRatings] = useState<RatingRow[]>([]);
  const [lists, setLists] = useState<ListRow[]>([]);
  const [follows, setFollows] = useState<FollowRow[]>([]);
  const [signedOut, setSignedOut] = useState(false);
  const [blockedPeople, setBlockedPeople] = useState<{ id: string; username: string }[]>([]);
  const { blocked, unblock } = useBlocked();
  const blockedKey = [...blocked].sort().join(",");
  useEffect(() => {
    let alive = true;
    if (!blockedKey) { setBlockedPeople([]); return; }
    supabase.from("profiles").select("id, username").in("id", blockedKey.split(",")).then(({ data }) => { if (alive) setBlockedPeople((data ?? []) as { id: string; username: string }[]); });
    return () => { alive = false; };
  }, [blockedKey]);

  useEffect(() => {
    (async () => {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) {
        setSignedOut(true);
        return;
      }
      const { data: prof } = await supabase
        .from("profiles").select("username").eq("id", uid).maybeSingle();
      setUsername(prof?.username ?? null);

      const { data: rs } = await supabase
        .from("ratings")
        .select("game_id, rating, review, updated_at")
        .eq("user_id", uid)
        .order("updated_at", { ascending: false });
      setRatings(rs ?? []);

      const { data: ls } = await supabase
        .from("lists")
        .select("id, title, is_public, created_at")
        .eq("user_id", uid)
        .order("created_at", { ascending: false });
      setLists(ls ?? []);
      const { data: fs } = await supabase
        .from("follows")
        .select("entity_type, entity_id, entity_name, is_favorite")
        .eq("user_id", uid)
        .order("is_favorite", { ascending: false });
      setFollows(fs ?? []);
    })();
  }, []);

  if (signedOut)
    return (
      <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">
        <Link href="/auth" className="text-accent">Sign in</Link> to see your profile.
      </main>
    );

  const avg =
    ratings.length > 0
      ? ratings.reduce((s, r) => s + Number(r.rating), 0) / ratings.length
      : null;

  const favs = follows.filter((f) => f.is_favorite);
  const rest = follows.filter((f) => !f.is_favorite);
  const href = (f: FollowRow) =>
    f.entity_type === "team" ? `/team/${f.entity_id}`
    : f.entity_type === "player" ? `/player/${f.entity_id}`
    : f.entity_type === "fighter" ? `/fighter/${f.entity_id}`
    : f.entity_type === "coach" ? `/coach/${f.entity_id}`
    : `/leagues`;
  const kind = (t: string) =>
    t === "team" ? "Team" : t === "player" ? "Player" : t === "fighter" ? "Fighter" : t === "coach" ? "Coach" : "League";
  const stat = (n: string, text: string) => (
    <span><span className="text-3xl leading-none text-zinc-100" style={display}>{n}</span> <span className={meta}>{text}</span></span>
  );
  const followRows = (rows: FollowRow[]) => (
    <div className="grid gap-x-10 sm:grid-cols-2">
      {rows.map((f, i) => <RuledLink key={i} href={href(f)} title={f.entity_name} right={<span className={meta}>{kind(f.entity_type)}</span>} />)}
    </div>
  );

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <header className="border-b border-zinc-700 pb-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <span className={label}>Your profile</span>
            {username && <Link href={`/u/${username}`} className={quiet}>View public profile</Link>}
          </div>
          <h1 className="mt-3 text-4xl leading-tight tracking-tight sm:text-5xl" style={display}>{username ? `@${username}` : "Your profile"}</h1>
          <div className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-2">
            {stat(String(ratings.length), "rated")}
            {stat(String(lists.length), lists.length === 1 ? "list" : "lists")}
            {avg ? stat(avg.toFixed(1), "average score") : null}
          </div>
        </header>

        {favs.length > 0 && (<><SectionTitle>Favorites</SectionTitle>{followRows(favs)}</>)}
        {rest.length > 0 && (<><SectionTitle>Following</SectionTitle>{followRows(rest)}</>)}

        <SectionTitle>Your ratings</SectionTitle>
        {ratings.map((r) => {
          const g = getGame(r.game_id);
          return (
            <RuledLink key={r.game_id} href={`/game/${r.game_id}`} title={g?.title ?? r.game_id} sub={r.review || undefined}
              right={<span className="text-2xl text-accent">{Number(r.rating).toFixed(1)}</span>} />
          );
        })}
        {ratings.length === 0 && <p className="py-4 text-sm text-zinc-400">Nothing rated yet.</p>}

        <SectionTitle right={<Link href="/lists/new" className={quiet}>New list</Link>}>Your lists</SectionTitle>
        {lists.map((l) => (
          <RuledLink key={l.id} href={`/lists/${l.id}`} title={l.title} right={<span className={meta}>{l.is_public ? "Public" : "Private"}</span>} />
        ))}
        {lists.length === 0 && <p className="py-4 text-sm text-zinc-400">No lists yet.</p>}

        {blockedPeople.length > 0 && (
          <>
            <SectionTitle>Blocked people</SectionTitle>
            {blockedPeople.map((b) => (
              <div key={b.id} className="flex items-baseline justify-between gap-4 border-b border-zinc-800 py-2.5">
                <Link href={`/u/${b.username}`} className="text-sm font-medium text-zinc-100 transition hover:text-accent">@{b.username}</Link>
                <button type="button" onClick={async () => { if (await unblock(b.id)) setBlockedPeople((p) => p.filter((x) => x.id !== b.id)); }} className={quiet}>Unblock</button>
              </div>
            ))}
          </>
        )}
      </div>
    </main>
  );
}
