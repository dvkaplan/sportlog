import { supabaseAdmin } from "./supabase-server";
import { gameSubject, entitySubject } from "./subjects";
import headlinesData from "./headlines.json";

const sinceIso = (days: number) => new Date(Date.now() - days * 86400000).toISOString();
async function usernames(ids: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const uniq = [...new Set(ids)].filter(Boolean);
  if (uniq.length === 0) return out;
  const { data } = await supabaseAdmin.from("profiles").select("id, username").in("id", uniq.slice(0, 500));
  for (const p of data ?? []) if (p.username) out[p.id] = p.username;
  return out;
}

// ---------------------------------------------------------------- popular lists
export type PopularList = { id: string; userId: string; title: string; description: string | null; username: string | null; likes: number; preview: string[]; created: string };

export async function getPopularLists(days = 7, limit = 6): Promise<PopularList[]> {
  try {
    const likes: Record<string, number> = {};
    const { data: likeRows } = await supabaseAdmin.from("list_likes").select("list_id").gte("created_at", sinceIso(days)).limit(5000);
    for (const r of likeRows ?? []) likes[r.list_id] = (likes[r.list_id] ?? 0) + 1;
    const likedIds = Object.entries(likes).sort((a, b) => b[1] - a[1]).slice(0, limit * 2).map(([id]) => id);

    type Row = { id: string; user_id: string; title: string; description: string | null; created_at: string };
    let rows: Row[] = [];
    if (likedIds.length) {
      const { data } = await supabaseAdmin.from("lists").select("id, user_id, title, description, created_at").eq("is_public", true).in("id", likedIds);
      rows = (data ?? []) as Row[];
    }
    if (rows.length < limit) { // not enough liked lists in this window: fill with the newest lists made in it
      const { data } = await supabaseAdmin.from("lists").select("id, user_id, title, description, created_at").eq("is_public", true)
        .gte("created_at", sinceIso(days)).order("created_at", { ascending: false }).limit(limit * 2);
      for (const r of (data ?? []) as Row[]) if (!rows.some((x) => String(x.id) === String(r.id))) rows.push(r);
    }
    rows = rows.sort((a, b) => (likes[String(b.id)] ?? 0) - (likes[String(a.id)] ?? 0) || b.created_at.localeCompare(a.created_at)).slice(0, limit);
    if (rows.length === 0) return [];

    const names = await usernames(rows.map((r) => r.user_id));
    const preview: Record<string, string[]> = {};
    const { data: items } = await supabaseAdmin.from("list_items").select("list_id, position, label").in("list_id", rows.map((r) => r.id)).lte("position", 3).order("position");
    for (const it of items ?? []) (preview[String(it.list_id)] ??= []).push(it.label);
    return rows.map((r) => ({ id: String(r.id), userId: String(r.user_id), title: r.title, description: r.description, username: names[r.user_id] ?? null, likes: likes[String(r.id)] ?? 0, preview: preview[String(r.id)] ?? [], created: r.created_at }));
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------- activity (the friends feed)
export type Activity = { key: string; kind: "game" | "entity"; reviewId: string; userId: string; username: string | null; rating: number; review: string; when: string; title: string; href: string | null; meta: string };

// Latest ratings and reviews. With `userIds`, only from those people.
export async function getActivity(userIds: string[] | null, limit = 12): Promise<Activity[]> {
  if (userIds && userIds.length === 0) return [];
  try {
    let gq = supabaseAdmin.from("ratings").select("id, user_id, game_id, rating, review, updated_at").order("updated_at", { ascending: false }).limit(limit);
    let eq = supabaseAdmin.from("entity_ratings").select("id, user_id, entity_type, entity_id, rating, review, updated_at").order("updated_at", { ascending: false }).limit(limit);
    if (userIds) { gq = gq.in("user_id", userIds.slice(0, 300)); eq = eq.in("user_id", userIds.slice(0, 300)); }
    const [{ data: games }, { data: ents }] = await Promise.all([gq, eq]);
    type Raw = { kind: "game" | "entity"; id: string; user_id: string; rating: number; review: string | null; updated_at: string; game_id?: string; entity_type?: string; entity_id?: string };
    const raw: Raw[] = [
      ...(games ?? []).map((r) => ({ kind: "game" as const, ...r })),
      ...(ents ?? []).map((r) => ({ kind: "entity" as const, ...r })),
    ].sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))).slice(0, limit);
    const names = await usernames(raw.map((r) => r.user_id));
    return Promise.all(raw.map(async (r) => {
      const s = r.kind === "game" ? await gameSubject(String(r.game_id)) : entitySubject(String(r.entity_type), String(r.entity_id));
      return { key: `${r.kind}-${r.id}`, kind: r.kind, reviewId: String(r.id), userId: r.user_id, username: names[r.user_id] ?? null, rating: Number(r.rating), review: String(r.review ?? "").trim(), when: r.updated_at, title: s.title, href: s.href, meta: s.meta };
    }));
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------- debates and headline threads
export type Debate = { id: string; question: string; sideA: string; sideB: string; votesA: number; votesB: number; comments: number; username: string | null; createdBy: string; created: string };
export type Headline = { id: string; league: string; title: string; url: string; published: string; comments: number };
type HeadlineRow = { id: string; league: string; title: string; url: string; published: string; score?: number };

async function commentCounts(kind: "debate" | "headline", ids: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  if (ids.length === 0) return out;
  const { data } = await supabaseAdmin.from("thread_comments").select("thread_id").eq("thread_kind", kind).in("thread_id", ids.slice(0, 300)).limit(5000);
  for (const r of data ?? []) out[r.thread_id] = (out[r.thread_id] ?? 0) + 1;
  return out;
}

// Liveliest first: votes and comments, with a boost for the newest so fresh debates get seen.
export async function getDebates(limit = 20): Promise<Debate[]> {
  try {
    const { data } = await supabaseAdmin.from("debates").select("id, question, side_a, side_b, created_by, created_at").order("created_at", { ascending: false }).limit(100);
    const rows = data ?? [];
    if (rows.length === 0) return [];
    const ids = rows.map((r) => String(r.id));
    const votes: Record<string, [number, number]> = {};
    const { data: vs } = await supabaseAdmin.from("debate_votes").select("debate_id, side").in("debate_id", ids).limit(10000);
    for (const v of vs ?? []) { const t = (votes[v.debate_id] ??= [0, 0]); t[v.side === 2 ? 1 : 0]++; }
    const [comments, names] = await Promise.all([commentCounts("debate", ids), usernames(rows.map((r) => r.created_by))]);
    const heat = (d: Debate) => d.votesA + d.votesB + d.comments * 2 + (Date.now() - Date.parse(d.created) < 3 * 86400000 ? 3 : 0);
    return rows
      .map((r) => ({ id: String(r.id), question: r.question, sideA: r.side_a, sideB: r.side_b, votesA: votes[r.id]?.[0] ?? 0, votesB: votes[r.id]?.[1] ?? 0, comments: comments[String(r.id)] ?? 0, username: names[r.created_by] ?? null, createdBy: String(r.created_by), created: r.created_at }))
      .sort((a, b) => heat(b) - heat(a) || b.created.localeCompare(a.created))
      .slice(0, limit);
  } catch {
    return [];
  }
}

export async function getDebate(id: string): Promise<Debate | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const { data: r } = await supabaseAdmin.from("debates").select("id, question, side_a, side_b, created_by, created_at").eq("id", id).maybeSingle();
    if (!r) return null;
    const { data: vs } = await supabaseAdmin.from("debate_votes").select("side").eq("debate_id", id).limit(10000);
    const a = (vs ?? []).filter((v) => v.side === 1).length, b = (vs ?? []).filter((v) => v.side === 2).length;
    const [comments, names] = await Promise.all([commentCounts("debate", [id]), usernames([r.created_by])]);
    return { id: String(r.id), question: r.question, sideA: r.side_a, sideB: r.side_b, votesA: a, votesB: b, comments: comments[id] ?? 0, username: names[r.created_by] ?? null, createdBy: String(r.created_by), created: r.created_at };
  } catch {
    return null;
  }
}

export const allHeadlines = () => (headlinesData as HeadlineRow[]);
export const getHeadline = (id: string) => allHeadlines().find((h) => h.id === id) ?? null;

// Today's talking points: newest headlines, with the most-discussed floated up.
export async function getHeadlines(limit = 6): Promise<Headline[]> {
  const rows = [...allHeadlines()].sort((a, b) => b.published.localeCompare(a.published)).slice(0, 40);
  let counts: Record<string, number> = {};
  try { counts = await commentCounts("headline", rows.map((r) => r.id)); } catch { /* comments unavailable */ }
  const fresh = (h: HeadlineRow) => (Date.now() - Date.parse(h.published) < 2 * 86400000 ? 1 : 0);
  return rows
    .map((h) => ({ ...h, comments: counts[h.id] ?? 0 }))
    // Most discussed first, then fresh stories, then the bigger story (the importer's score), then the newer one.
    .sort((a, b) => (b.comments * 2 + fresh(b)) - (a.comments * 2 + fresh(a)) || (b.score ?? 0) - (a.score ?? 0) || b.published.localeCompare(a.published))
    .slice(0, limit);
}
