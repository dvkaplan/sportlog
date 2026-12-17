"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { explain, REPORT_REASONS, useIsAdmin, type ReportKind } from "@/lib/safety";
import { SectionTitle, display, label, meta, action, quiet } from "@/components/editorial";

// The moderation queue. Only people in the `admins` table see anything here, and the database
// refuses every action below for anyone else (supabase/phase-42-safety.sql).
type Report = { id: string; reporter_id: string; target_kind: ReportKind; target_id: string; target_user: string | null; reason: string; note: string | null; created_at: string };
type Target = { author: string | null; text: string; sub?: string; href: string | null };
type Group = { key: string; kind: ReportKind; id: string; reports: Report[] };

const KIND: Record<ReportKind, { name: string; table: string | null }> = {
  review_game: { name: "Review", table: "ratings" },
  review_entity: { name: "Review", table: "entity_ratings" },
  review_comment: { name: "Comment on a review", table: "review_comments" },
  thread_comment: { name: "Comment", table: "thread_comments" },
  debate: { name: "Debate", table: "debates" },
  list: { name: "List", table: "lists" },
  user: { name: "Profile", table: null },
};
const REASON = Object.fromEntries(REPORT_REASONS);
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function AdminPage() {
  const { admin, userId, ready } = useIsAdmin();
  const [groups, setGroups] = useState<Group[]>([]);
  const [targets, setTargets] = useState<Record<string, Target | null>>({});
  const [names, setNames] = useState<Record<string, string>>({});
  const [banned, setBanned] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("reports").select("id, reporter_id, target_kind, target_id, target_user, reason, note, created_at").eq("status", "open").order("created_at", { ascending: true }).limit(500);
    if (error) { setErr("Reports could not be loaded. Has the Phase 42 database step been run?"); setLoaded(true); return; }
    const reports = (data ?? []) as Report[];
    const byKey = new Map<string, Group>();
    for (const r of reports) {
      const key = `${r.target_kind}|${r.target_id}`;
      if (!byKey.has(key)) byKey.set(key, { key, kind: r.target_kind, id: r.target_id, reports: [] });
      byKey.get(key)!.reports.push(r);
    }
    const list = [...byKey.values()].sort((a, b) => b.reports.length - a.reports.length || a.reports[0].created_at.localeCompare(b.reports[0].created_at));

    // The reported content itself, one request per kind.
    const found: Record<string, Target | null> = {};
    const ids = (k: ReportKind) => list.filter((g) => g.kind === k).map((g) => g.id);
    const put = (k: ReportKind, id: string, t: Target) => { found[`${k}|${id}`] = t; };
    const fetchRows = async (table: string, cols: string, k: ReportKind) => {
      const want = ids(k);
      if (want.length === 0) return [] as Record<string, string>[];
      const { data: rows } = await supabase.from(table).select(cols).in("id", want);
      return (rows ?? []) as unknown as Record<string, string>[];
    };
    const [rg, re, rc, tc, db, ls, us] = await Promise.all([
      fetchRows("ratings", "id, user_id, game_id, rating, review", "review_game"),
      fetchRows("entity_ratings", "id, user_id, entity_type, entity_id, rating, review", "review_entity"),
      fetchRows("review_comments", "id, user_id, body, review_kind, review_id", "review_comment"),
      fetchRows("thread_comments", "id, user_id, body, thread_kind, thread_id", "thread_comment"),
      fetchRows("debates", "id, created_by, question, side_a, side_b", "debate"),
      fetchRows("lists", "id, user_id, title, description", "list"),
      fetchRows("profiles", "id, username", "user"),
    ]);
    for (const r of rg) put("review_game", String(r.id), { author: r.user_id, text: r.review || "(rating only, no text)", sub: `Rated ${Number(r.rating).toFixed(1)}, ${r.game_id}`, href: `/review/g-${r.id}` });
    for (const r of re) put("review_entity", String(r.id), { author: r.user_id, text: r.review || "(rating only, no text)", sub: `Rated ${Number(r.rating).toFixed(1)}, ${r.entity_type} ${r.entity_id}`, href: `/review/e-${r.id}` });
    for (const r of rc) put("review_comment", String(r.id), { author: r.user_id, text: r.body, href: `/review/${r.review_kind === "game" ? "g" : "e"}-${r.review_id}` });
    for (const r of tc) put("thread_comment", String(r.id), { author: r.user_id, text: r.body, href: `/debates/${r.thread_kind === "headline" ? "h-" : ""}${r.thread_id}` });
    for (const r of db) put("debate", String(r.id), { author: r.created_by, text: r.question, sub: `${r.side_a} or ${r.side_b}`, href: `/debates/${r.id}` });
    for (const r of ls) put("list", String(r.id), { author: r.user_id, text: r.title, sub: r.description ?? undefined, href: `/lists/${r.id}` });
    for (const r of us) put("user", String(r.id), { author: String(r.id), text: `@${r.username}`, href: `/u/${r.username}` });
    for (const g of list) if (!(g.key in found)) found[g.key] = null; // already deleted by its author

    const people = new Set<string>();
    for (const r of reports) { people.add(r.reporter_id); if (r.target_user) people.add(r.target_user); }
    for (const t of Object.values(found)) if (t?.author) people.add(t.author);
    const { data: bans } = await supabase.from("banned_users").select("user_id").limit(1000);
    const bannedIds = ((bans ?? []) as { user_id: string }[]).map((b) => b.user_id);
    bannedIds.forEach((b) => people.add(b));
    const map: Record<string, string> = {};
    if (people.size) {
      const { data: profs } = await supabase.from("profiles").select("id, username").in("id", [...people]);
      ((profs ?? []) as { id: string; username: string }[]).forEach((p) => { map[p.id] = p.username; });
    }
    setGroups(list); setTargets(found); setNames(map); setBanned(new Set(bannedIds)); setLoaded(true);
  }, []);

  useEffect(() => { if (admin) void Promise.resolve().then(load); }, [admin, load]);

  async function resolve(g: Group, status: "removed" | "dismissed") {
    const { error } = await supabase.from("reports").update({ status, resolved_at: new Date().toISOString(), resolved_by: userId })
      .eq("target_kind", g.kind).eq("target_id", g.id).eq("status", "open");
    if (error) throw error;
  }
  async function run(key: string, fn: () => Promise<void>) {
    if (busy) return;
    setBusy(key); setErr(null);
    try { await fn(); await load(); } catch (e) { setErr(explain(e as { message?: string; code?: string }, "That did not work. Please try again.")); }
    setBusy(null);
  }
  const remove = (g: Group) => run(g.key, async () => {
    const table = KIND[g.kind].table;
    if (!table) return;
    if (!confirm("Remove this for everyone? This cannot be undone.")) return;
    if (g.kind === "list") { const { error } = await supabase.from("list_items").delete().eq("list_id", g.id); if (error) throw error; }
    const { data, error } = await supabase.from(table).delete().eq("id", g.id).select("id");
    if (error) throw error;
    if (targets[g.key] && (data ?? []).length === 0) throw new Error("row-level security"); // nothing was deleted: not allowed
    await resolve(g, "removed");
  });
  const dismiss = (g: Group) => run(g.key, () => resolve(g, "dismissed"));
  const ban = (uid: string) => run(`ban-${uid}`, async () => {
    if (!confirm(`Stop @${names[uid] ?? "this person"} from posting? Their existing posts stay until you remove them.`)) return;
    const { error } = await supabase.from("banned_users").insert({ user_id: uid, banned_by: userId, reason: "Reported content" });
    if (error && error.code !== "23505") throw error;
  });
  const unban = (uid: string) => run(`ban-${uid}`, async () => {
    const { error } = await supabase.from("banned_users").delete().eq("user_id", uid);
    if (error) throw error;
  });

  const shell = (body: React.ReactNode) => (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <header className="border-b border-zinc-700 pb-6">
          <span className={label}>Moderation</span>
          <h1 className="mt-3 text-4xl leading-tight tracking-tight sm:text-5xl" style={display}>Reports</h1>
        </header>
        {body}
      </div>
    </main>
  );
  if (!ready || admin === null) return shell(<p className="py-6 text-sm text-zinc-400">Loading</p>);
  if (!admin) return shell(<p className="py-6 text-sm text-zinc-300">This page is for Sportlog moderators.</p>);

  const person = (uid: string | null) => (uid ? (names[uid] ? <Link href={`/u/${names[uid]}`} className="text-zinc-100 transition hover:text-accent">@{names[uid]}</Link> : <span>@Fan-{uid.slice(0, 4)}</span>) : <span>unknown</span>);
  return shell(
    <>
      {err && <p className="mt-4 text-sm text-red-400">{err}</p>}
      <p className="mt-4 text-sm text-zinc-300">{loaded ? (groups.length === 0 ? "Nothing is waiting for review." : `${groups.length} item${groups.length === 1 ? "" : "s"} waiting, most reported first.`) : "Loading"}</p>

      {groups.map((g) => {
        const t = targets[g.key];
        const author = t?.author ?? g.reports[0].target_user;
        const isBanned = !!author && banned.has(author);
        return (
          <section key={g.key} className="border-b border-zinc-800 py-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <span className={label}>{KIND[g.kind].name}</span>
              <span className={meta}>{g.reports.length} report{g.reports.length === 1 ? "" : "s"}, first {when(g.reports[0].created_at)}</span>
            </div>
            <div className="mt-2 text-xs uppercase tracking-[0.12em] text-zinc-300">By {person(author)}{isBanned && <span className="ml-3 text-accent">Banned</span>}</div>
            {t ? (
              <>
                <p className="mt-2 whitespace-pre-line break-words text-base leading-relaxed text-zinc-100">{t.text}</p>
                {t.sub && <p className={`mt-1 ${meta}`}>{t.sub}</p>}
              </>
            ) : <p className="mt-2 text-sm text-zinc-400">This was already deleted by its author.</p>}
            <ul className="mt-3 border-l border-zinc-700 pl-4">
              {g.reports.map((r) => (
                <li key={r.id} className="py-1 text-sm text-zinc-300">
                  <span className="text-zinc-100">{REASON[r.reason] ?? r.reason}</span>{r.note ? `: ${r.note}` : ""} <span className="text-xs text-zinc-500">from {person(r.reporter_id)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
              {t && KIND[g.kind].table && <button type="button" onClick={() => remove(g)} disabled={!!busy} className={action}>Remove it</button>}
              <button type="button" onClick={() => dismiss(g)} disabled={!!busy} className={quiet}>{t ? "Leave it up" : "Clear"}</button>
              {author && author !== userId && (isBanned
                ? <button type="button" onClick={() => unban(author)} disabled={!!busy} className={quiet}>Unban author</button>
                : <button type="button" onClick={() => ban(author)} disabled={!!busy} className={quiet}>Ban author</button>)}
              {t?.href && <Link href={t.href} className="text-xs uppercase tracking-[0.12em] text-zinc-400 transition hover:text-accent">Open</Link>}
            </div>
          </section>
        );
      })}

      {banned.size > 0 && (
        <>
          <SectionTitle>Banned people</SectionTitle>
          {[...banned].map((uid) => (
            <div key={uid} className="flex items-baseline justify-between gap-4 border-b border-zinc-800 py-2.5 text-sm">
              {person(uid)}
              <button type="button" onClick={() => unban(uid)} disabled={!!busy} className={quiet}>Unban</button>
            </div>
          ))}
        </>
      )}
    </>,
  );
}
