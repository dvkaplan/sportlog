"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import ReportButton from "@/components/ReportButton";
import { explain, useBlocked } from "@/lib/safety";

// A comment thread with replies and likes. Used under debates and headline threads.
type Row = { id: string; parent_id: string | null; user_id: string; body: string; created_at: string };
type Sort = "top" | "new";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
const label = "text-xs uppercase tracking-[0.12em]";
const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z" />
    </svg>
  );
}

function Composer({ placeholder, cta, onPost, autoFocus, onCancel }: { placeholder: string; cta: string; onPost: (text: string) => Promise<boolean>; autoFocus?: boolean; onCancel?: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    if (!text.trim() || busy) return;
    setBusy(true);
    const ok = await onPost(text.trim().slice(0, 2000));
    setBusy(false);
    if (ok) setText("");
  }
  return (
    <div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={2} autoFocus={autoFocus} placeholder={placeholder}
        className="w-full border-0 border-b border-zinc-700 bg-transparent px-0 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-accent" />
      <div className="mt-3 flex justify-end gap-5">
        {onCancel && <button type="button" onClick={onCancel} className={`${label} text-zinc-400 transition hover:text-zinc-100`}>Cancel</button>}
        <button type="button" onClick={send} disabled={busy || !text.trim()}
          className="border-b border-accent pb-0.5 text-xs font-semibold uppercase tracking-[0.15em] text-accent transition hover:text-zinc-100 disabled:opacity-50">
          {busy ? "Posting…" : cta}
        </button>
      </div>
    </div>
  );
}

export default function Thread({ kind, threadId }: { kind: "debate" | "headline"; threadId: string }) {
  const router = useRouter();
  const { userId, ready, blocked } = useBlocked();
  const [allRows, setRows] = useState<Row[]>([]);
  const rows = allRows.filter((r) => !blocked.has(r.user_id)); // posts from people you blocked are hidden
  const [names, setNames] = useState<Record<string, string>>({});
  const [likes, setLikes] = useState<Record<string, number>>({});
  const [mine, setMine] = useState<Record<string, boolean>>({});
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("top");
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("thread_comments").select("id, parent_id, user_id, body, created_at")
      .eq("thread_kind", kind).eq("thread_id", threadId).order("created_at", { ascending: true }).limit(1000);
    setLoaded(true);
    if (error) { setErr("Comments are not available right now."); return; }
    const list = (data ?? []) as Row[];
    setRows(list);
    const ids = list.map((r) => r.id);
    const people = Array.from(new Set(list.map((r) => r.user_id)));
    if (people.length) {
      const { data: profs } = await supabase.from("profiles").select("id, username").in("id", people);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p) => { if (p.username) map[p.id] = p.username; });
      setNames(map);
    }
    if (ids.length) {
      const { data: ls } = await supabase.from("thread_comment_likes").select("comment_id, user_id").in("comment_id", ids).limit(10000);
      const c: Record<string, number> = {}, m: Record<string, boolean> = {};
      for (const l of (ls ?? []) as { comment_id: string; user_id: string }[]) { c[l.comment_id] = (c[l.comment_id] ?? 0) + 1; if (userId && l.user_id === userId) m[l.comment_id] = true; }
      setLikes(c); setMine(m);
    }
  }, [kind, threadId, userId]);

  useEffect(() => { load(); }, [load]);

  async function post(text: string, parent: string | null) {
    if (!userId) { router.push("/auth"); return false; }
    setErr(null);
    const { error } = await supabase.from("thread_comments").insert({ thread_kind: kind, thread_id: threadId, parent_id: parent, user_id: userId, body: text });
    if (error) { setErr(explain(error, "Your comment did not post. Please try again.")); return false; }
    setReplyTo(null);
    await load();
    return true;
  }
  async function remove(id: string) {
    const { error } = await supabase.from("thread_comments").delete().eq("id", id);
    if (error) { setErr(explain(error, "That comment could not be deleted.")); return; }
    setRows((r) => r.filter((c) => c.id !== id && c.parent_id !== id));
  }
  async function toggleLike(id: string) {
    if (!userId) { router.push("/auth"); return; }
    const was = !!mine[id];
    const apply = (on: boolean) => { setMine((m) => ({ ...m, [id]: on })); setLikes((c) => ({ ...c, [id]: Math.max(0, (c[id] ?? 0) + (on ? 1 : -1)) })); };
    apply(!was);
    const { error } = was
      ? await supabase.from("thread_comment_likes").delete().match({ comment_id: id, user_id: userId })
      : await supabase.from("thread_comment_likes").insert({ comment_id: id, user_id: userId });
    if (error && error.code !== "23505") apply(was);
  }

  const top = rows.filter((r) => !r.parent_id);
  const repliesOf = (id: string) => rows.filter((r) => r.parent_id === id);
  const ordered = [...top].sort((a, b) => sort === "new"
    ? b.created_at.localeCompare(a.created_at)
    : ((likes[b.id] ?? 0) + repliesOf(b.id).length) - ((likes[a.id] ?? 0) + repliesOf(a.id).length) || a.created_at.localeCompare(b.created_at));

  const comment = (c: Row, reply = false) => {
    const name = names[c.user_id];
    return (
      <div className={reply ? "border-l border-zinc-700 pl-5 pt-4" : ""}>
        <div className="flex items-baseline gap-4">
          {name
            ? <Link href={`/u/${name}`} className={`${label} text-zinc-100 transition hover:text-accent`}>@{name}</Link>
            : <span className={`${label} text-zinc-300`}>@Fan-{c.user_id.slice(0, 4)}</span>}
          <span className={`${label} text-zinc-500`}>{ago(c.created_at)}</span>
        </div>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-100">{c.body}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <button type="button" onClick={() => toggleLike(c.id)} aria-pressed={!!mine[c.id]}
            className={`inline-flex items-center gap-1.5 ${label} transition hover:text-accent ${mine[c.id] ? "text-accent" : "text-zinc-300"}`}>
            <Heart filled={!!mine[c.id]} />
            <span>{likes[c.id] ? likes[c.id] : "Like"}</span>
          </button>
          {!reply && <button type="button" onClick={() => setReplyTo(replyTo === c.id ? null : c.id)} className={`${label} text-zinc-300 transition hover:text-accent`}>Reply</button>}
          {userId === c.user_id && <button type="button" onClick={() => remove(c.id)} className={`${label} text-zinc-500 transition hover:text-accent`}>Delete</button>}
          <ReportButton kind="thread_comment" id={c.id} authorId={c.user_id} />
        </div>
      </div>
    );
  };

  return (
    <section className="mt-12">
      <div className="flex items-baseline justify-between border-b border-zinc-700 pb-2">
        <h2 className="flex items-baseline gap-3">
          <span className="text-2xl leading-none text-zinc-100" style={display}>Comments</span>
          <span className="text-[11px] uppercase tracking-[0.15em] text-zinc-400">{rows.length}</span>
        </h2>
        {top.length > 1 && (
          <div className="flex gap-4">
            {(["top", "new"] as Sort[]).map((s) => (
              <button key={s} type="button" onClick={() => setSort(s)} className={`${label} transition hover:text-accent ${sort === s ? "border-b border-accent text-accent" : "text-zinc-300"}`}>{s === "top" ? "Top" : "Newest"}</button>
            ))}
          </div>
        )}
      </div>

      <div className="border-b border-zinc-800 py-5">
        {!ready ? null : userId
          ? <Composer placeholder="Make your case…" cta="Post comment" onPost={(t) => post(t, null)} />
          : <p className="text-sm text-zinc-300"><Link href="/auth" className="text-accent hover:underline">Sign in</Link> to comment, like and reply.</p>}
      </div>

      <ol>
        {ordered.map((c) => (
          <li key={c.id} className="border-b border-zinc-800 py-5">
            {comment(c)}
            {repliesOf(c.id).map((r) => <div key={r.id} className="ml-2 sm:ml-6">{comment(r, true)}</div>)}
            {replyTo === c.id && (
              <div className="ml-2 mt-4 border-l border-zinc-700 pl-5 sm:ml-6">
                <Composer placeholder={`Reply to @${names[c.user_id] ?? "Fan"}…`} cta="Post reply" autoFocus onPost={(t) => post(t, c.id)} onCancel={() => setReplyTo(null)} />
              </div>
            )}
          </li>
        ))}
      </ol>
      {loaded && rows.length === 0 && !err && <p className="py-5 text-sm text-zinc-400">No comments yet. Start it off.</p>}
      {err && <p className="py-3 text-sm text-red-400">{err}</p>}
    </section>
  );
}
