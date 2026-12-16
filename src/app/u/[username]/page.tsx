import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase-server";
import { getActivity } from "@/lib/community";
import { ActivityRows } from "@/components/ActivityFeed";
import ProfileHeader from "@/components/ProfileHeader";

export const dynamic = "force-dynamic";
const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;

export default async function UserPage({ params }: { params: Promise<{ username: string }> }) {
  const { username: raw } = await params;
  const username = decodeURIComponent(raw);
  if (!/^[A-Za-z0-9_]{1,40}$/.test(username)) notFound();

  const { data: profile } = await supabaseAdmin.from("profiles").select("id, username").ilike("username", username.replace(/[_%]/g, "\\$&")).limit(1).maybeSingle();
  if (!profile || String(profile.username).toLowerCase() !== username.toLowerCase()) notFound();
  const uid = profile.id as string;

  const count = async (table: string, column: string) => {
    try { const { count: n } = await supabaseAdmin.from(table).select("*", { count: "exact", head: true }).eq(column, uid); return n ?? 0; } catch { return 0; }
  };
  const [followers, following, games, others, activity, listsRes] = await Promise.all([
    count("user_follows", "following_id"), count("user_follows", "follower_id"), count("ratings", "user_id"), count("entity_ratings", "user_id"),
    getActivity([uid], 20),
    supabaseAdmin.from("lists").select("id, title, created_at").eq("user_id", uid).eq("is_public", true).order("created_at", { ascending: false }).limit(20),
  ]);
  const lists = listsRes.data ?? [];
  const head = "border-b border-zinc-700 pb-2 text-2xl leading-none";

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <ProfileHeader userId={uid} username={profile.username} followers={followers} following={following} ratings={games + others} lists={lists.length} />

        <section className="mt-12">
          <h2 className={head} style={display}>Recent ratings</h2>
          {activity.length > 0 ? <ActivityRows items={activity} /> : <p className="py-5 text-sm text-zinc-400">Nothing rated yet.</p>}
        </section>

        <section className="mt-12">
          <h2 className={head} style={display}>Lists</h2>
          <ol>
            {lists.map((l) => (
              <li key={l.id} className="border-b border-zinc-800">
                <Link href={`/lists/${l.id}`} className="group block py-3 text-base font-medium transition hover:bg-zinc-900 hover:text-accent">{l.title}</Link>
              </li>
            ))}
          </ol>
          {lists.length === 0 && <p className="py-5 text-sm text-zinc-400">No public lists yet.</p>}
        </section>
      </div>
    </main>
  );
}
