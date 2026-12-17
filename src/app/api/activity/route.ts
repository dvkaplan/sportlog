import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";
import { getActivity } from "@/lib/community";

// ?follower=<user id>  -> the latest ratings and reviews from the people that user follows
// ?user=<user id>      -> one person's latest ratings and reviews (their profile page)
// (neither)            -> everyone's latest
// Follows, ratings and reviews are all public on SportLog, so this needs no sign-in.
export async function GET(req: NextRequest) {
  const uuid = /^[0-9a-f-]{36}$/i;
  const follower = req.nextUrl.searchParams.get("follower");
  const user = req.nextUrl.searchParams.get("user");
  // One person's own page may ask for more rows than a feed does.
  const limit = Math.min(user ? 100 : 40, Math.max(1, Number(req.nextUrl.searchParams.get("limit")) || 12));
  if (user && uuid.test(user)) return NextResponse.json({ items: await getActivity([user], limit) });
  if (follower && uuid.test(follower)) {
    let ids: string[] = [];
    try {
      const { data } = await supabaseAdmin.from("user_follows").select("following_id").eq("follower_id", follower).limit(1000);
      ids = (data ?? []).map((r) => r.following_id);
    } catch { /* table not there yet */ }
    return NextResponse.json({ following: ids.length, items: await getActivity(ids, limit) });
  }
  return NextResponse.json({ items: await getActivity(null, limit) });
}
