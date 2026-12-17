import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";

// Deletes the signed-in person's account and everything they posted.
// The caller proves who they are with their own sign-in token; nobody can delete someone else.
export const dynamic = "force-dynamic";

type Row = Record<string, string>;
// A table that is not there yet (a database step that has not been run) holds nothing to delete.
const missing = (e: { code?: string; message?: string }) => e.code === "42P01" || e.code === "PGRST205" || /does not exist|could not find the table/i.test(e.message ?? "");
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

// Every id in `col` where `where` = `value`, past the 1,000-row page limit.
async function ids(table: string, col: string, where: string, value: string): Promise<string[]> {
  const out: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabaseAdmin.from(table).select(col).eq(where, value).range(from, from + 999);
    if (error) { if (missing(error)) return out; throw new Error(`${table}: ${error.message}`); }
    const rows = (data ?? []) as unknown as Row[];
    out.push(...rows.map((r) => String(r[col])));
    if (rows.length < 1000) return out;
  }
}
async function removeWhere(table: string, col: string, value: string) {
  const { error } = await supabaseAdmin.from(table).delete().eq(col, value);
  if (error && !missing(error)) throw new Error(`${table}: ${error.message}`);
}
async function removeIn(table: string, col: string, values: string[], extra?: [string, string]) {
  for (let i = 0; i < values.length; i += 150) {
    let q = supabaseAdmin.from(table).delete().in(col, values.slice(i, i + 150));
    if (extra) q = q.eq(extra[0], extra[1]);
    const { error } = await q;
    if (error && !missing(error)) throw new Error(`${table}: ${error.message}`);
  }
}

export async function POST(req: NextRequest) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return fail(503, "Account deletion is not set up on this server.");
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return fail(401, "Sign in again, then try once more.");
  const { data: who, error: whoErr } = await supabaseAdmin.auth.getUser(token);
  const uid = who?.user?.id;
  if (whoErr || !uid) return fail(401, "Sign in again, then try once more.");
  const body = (await req.json().catch(() => null)) as { confirm?: string } | null;
  if (body?.confirm !== "DELETE") return fail(400, "Type DELETE to confirm.");

  try {
    // Things other people attached to this person's posts go first.
    const [gameReviews, entityReviews, lists, debates] = await Promise.all([
      ids("ratings", "id", "user_id", uid), ids("entity_ratings", "id", "user_id", uid),
      ids("lists", "id", "user_id", uid), ids("debates", "id", "created_by", uid),
    ]);
    await removeIn("review_likes", "review_id", gameReviews, ["review_kind", "game"]);
    await removeIn("review_comments", "review_id", gameReviews, ["review_kind", "game"]);
    await removeIn("review_likes", "review_id", entityReviews, ["review_kind", "entity"]);
    await removeIn("review_comments", "review_id", entityReviews, ["review_kind", "entity"]);
    await removeIn("list_items", "list_id", lists);
    await removeIn("list_likes", "list_id", lists);
    await removeIn("thread_comments", "thread_id", debates, ["thread_kind", "debate"]);

    // Then everything the person did themselves.
    const own: [string, string][] = [
      ["review_likes", "user_id"], ["review_comments", "user_id"], ["thread_comment_likes", "user_id"], ["thread_comments", "user_id"],
      ["debate_votes", "user_id"], ["debates", "created_by"], ["list_likes", "user_id"], ["lists", "user_id"],
      ["ratings", "user_id"], ["entity_ratings", "user_id"], ["follows", "user_id"],
      ["user_follows", "follower_id"], ["user_follows", "following_id"], ["user_blocks", "blocker_id"], ["user_blocks", "blocked_id"],
      ["notifications", "user_id"], ["notifications", "actor_id"], ["device_tokens", "user_id"], ["reports", "reporter_id"], ["banned_users", "user_id"], ["admins", "user_id"], ["profiles", "id"],
    ];
    for (const [table, col] of own) await removeWhere(table, col, uid);

    // Last, the sign-in itself. After this the email address is free to use again.
    const { error } = await supabaseAdmin.auth.admin.deleteUser(uid);
    if (error) throw new Error(`sign-in: ${error.message}`);
  } catch (e) {
    console.error("account delete failed", uid, e);
    return fail(500, "Something went wrong and your account was not fully deleted. Try again, or write to us and we will finish it.");
  }
  return NextResponse.json({ ok: true });
}
