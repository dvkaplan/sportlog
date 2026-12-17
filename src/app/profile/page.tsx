"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Activity } from "@/lib/community";
import { CONTACT_EMAIL } from "@/lib/site";
import { forgetPush } from "@/lib/native";
import { useBlocked } from "@/lib/safety";
import { SectionTitle, RuledLink, display, label, meta, quiet } from "@/components/editorial";

type ListRow = { id: string; title: string; is_public: boolean; created_at: string };
type FollowRow = { entity_type: string; entity_id: string; entity_name: string; is_favorite: boolean };

export default function ProfilePage() {
  const [username, setUsername] = useState<string | null>(null);
  const [rated, setRated] = useState<Activity[] | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const [lists, setLists] = useState<ListRow[]>([]);
  const [follows, setFollows] = useState<FollowRow[]>([]);
  const [signedOut, setSignedOut] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  async function deleteAccount() {
    if (confirmText !== "DELETE" || deleteBusy) return;
    setDeleteBusy(true); setDeleteErr(null);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Sign in again, then try once more.");
      const res = await fetch("/api/account/delete", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ confirm: "DELETE" }) });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Your account was not deleted. Please try again.");
      await supabase.auth.signOut();
      setDeleted(true);
      setTimeout(() => { window.location.href = "/"; }, 2500);
    } catch (e) {
      setDeleteErr(e instanceof Error ? e.message : "Your account was not deleted. Please try again.");
      setDeleteBusy(false);
    }
  }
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
      setEmail(userData.user?.email ?? null);
      const { data: prof } = await supabase
        .from("profiles").select("username").eq("id", uid).maybeSingle();
      setUsername(prof?.username ?? null);

      // Names and links for what was rated come from the server, which knows every game, season, event,
      // player, coach and fighter. The two small queries below are only for the count and the average.
      fetch(`/api/activity?user=${uid}&limit=100`).then((r) => r.json())
        .then((j) => setRated((j.items ?? []) as Activity[])).catch(() => setRated([]));
      const [{ data: gs }, { data: es }] = await Promise.all([
        supabase.from("ratings").select("rating").eq("user_id", uid).limit(1000),
        supabase.from("entity_ratings").select("rating").eq("user_id", uid).limit(1000),
      ]);
      setScores([...(gs ?? []), ...(es ?? [])].map((r) => Number(r.rating)));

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

  if (deleted)
    return (
      <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-100">
        Your account and everything you posted have been deleted. Taking you home.
      </main>
    );
  if (signedOut)
    return (
      <main className="mx-auto min-h-screen max-w-3xl px-6 pt-16 text-sm text-zinc-300">
        <Link href="/auth" className="text-accent">Sign in</Link> to see your profile.
      </main>
    );

  const avg = scores.length > 0 ? scores.reduce((s, r) => s + r, 0) / scores.length : null;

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
            {stat(String(scores.length), "rated")}
            {stat(String(lists.length), lists.length === 1 ? "list" : "lists")}
            {avg ? stat(avg.toFixed(1), "average score") : null}
          </div>
        </header>

        {favs.length > 0 && (<><SectionTitle>Favorites</SectionTitle>{followRows(favs)}</>)}
        {rest.length > 0 && (<><SectionTitle>Following</SectionTitle>{followRows(rest)}</>)}

        <SectionTitle>Your ratings</SectionTitle>
        {rated === null && <p className={`py-4 ${meta}`}>Loading</p>}
        {(rated ?? []).map((a) => (
          <div key={a.key} className="flex items-baseline justify-between gap-5 border-b border-zinc-800 py-3">
            <div className="min-w-0">
              <Link href={a.href ?? "/"} className="block truncate text-sm font-medium leading-tight text-zinc-100 transition hover:text-accent">{a.title}</Link>
              {a.meta && <div className={`mt-1 truncate ${meta}`}>{a.meta}</div>}
              {a.review && (
                <Link href={`/review/${a.kind === "game" ? "g" : "e"}-${a.reviewId}`} className="mt-1.5 block truncate text-sm text-zinc-300 transition hover:text-zinc-100">{a.review}</Link>
              )}
            </div>
            <span className="shrink-0 text-2xl leading-none text-accent" style={display}>{a.rating.toFixed(1)}</span>
          </div>
        ))}
        {rated !== null && rated.length === 0 && <p className="py-4 text-sm text-zinc-400">Nothing rated yet.</p>}
        {rated !== null && scores.length > rated.length && <p className={`py-3 ${meta}`}>Showing your latest {rated.length}</p>}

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

        <SectionTitle>Account</SectionTitle>
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-zinc-800 py-3">
          <div className="min-w-0">
            <div className="text-sm font-medium text-zinc-100">Password</div>
            {email && <div className={`mt-0.5 truncate ${meta}`}>Signed in as {email}</div>}
          </div>
          <Link href="/auth/reset" className={quiet}>Change password</Link>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-zinc-800 py-3">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/support" className={quiet}>Support</Link>
            <Link href="/terms" className={quiet}>Terms</Link>
            <Link href="/privacy" className={quiet}>Privacy</Link>
            <a href={`mailto:${CONTACT_EMAIL}`} className={quiet}>Contact</a>
          </div>
          <button type="button" onClick={async () => { await forgetPush(); await supabase.auth.signOut(); window.location.href = "/"; }} className={quiet}>Sign out</button>
        </div>
        <div className="border-b border-zinc-800 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div className="min-w-0">
              <div className="text-sm font-medium text-zinc-100">Delete account</div>
              <div className="mt-0.5 text-sm text-zinc-400">Removes your account, username and everything you posted. This cannot be undone.</div>
            </div>
            {!deleting && <button type="button" onClick={() => setDeleting(true)} className="border-b border-zinc-600 pb-0.5 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-200 transition hover:border-red-400 hover:text-red-400">Delete my account</button>}
          </div>
          {deleting && (
            <form className="mt-4 border-l border-zinc-700 pl-4" onSubmit={(e) => { e.preventDefault(); deleteAccount(); }}>
              <label className="block text-sm text-zinc-200" htmlFor="confirm-delete">To confirm, type DELETE in capital letters.</label>
              <input id="confirm-delete" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" className="mt-2 w-40 border-0 border-b border-zinc-700 bg-transparent px-0 py-1.5 text-sm text-zinc-100 outline-none focus:border-red-400" />
              <div className="mt-4 flex flex-wrap items-center gap-5">
                <button type="submit" disabled={confirmText !== "DELETE" || deleteBusy} className="border-b border-red-400 pb-0.5 text-xs font-semibold uppercase tracking-[0.15em] text-red-400 transition hover:text-zinc-100 disabled:opacity-40">{deleteBusy ? "Deleting" : "Delete everything"}</button>
                <button type="button" onClick={() => { setDeleting(false); setConfirmText(""); setDeleteErr(null); }} className="text-xs uppercase tracking-[0.12em] text-zinc-400 transition hover:text-zinc-100">Cancel</button>
              </div>
              {deleteErr && <p className="mt-3 text-sm text-red-400">{deleteErr}</p>}
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
