"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/use-user";

// Follow / unfollow another person. Shows nothing on your own profile.
export default function UserFollowButton({ targetId, onChange }: { targetId: string; onChange?: (delta: number) => void }) {
  const router = useRouter();
  const { userId, ready } = useUser();
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId || userId === targetId) return;
    let alive = true;
    supabase.from("user_follows").select("following_id").eq("follower_id", userId).eq("following_id", targetId).maybeSingle()
      .then(({ data }) => { if (alive) setFollowing(!!data); });
    return () => { alive = false; };
  }, [userId, targetId]);

  if (!ready || userId === targetId) return null;

  async function toggle() {
    if (!userId) { router.push("/auth"); return; }
    if (busy) return;
    setBusy(true);
    const was = following;
    setFollowing(!was); onChange?.(was ? -1 : 1);
    const { error } = was
      ? await supabase.from("user_follows").delete().match({ follower_id: userId, following_id: targetId })
      : await supabase.from("user_follows").insert({ follower_id: userId, following_id: targetId });
    if (error && error.code !== "23505") { setFollowing(was); onChange?.(was ? 1 : -1); }
    setBusy(false);
  }

  return (
    <button type="button" onClick={toggle} aria-pressed={following}
      className={`border px-5 py-2 text-xs font-semibold uppercase tracking-[0.15em] transition ${following ? "border-zinc-600 text-zinc-100 hover:border-accent hover:text-accent" : "border-accent bg-accent text-zinc-950 hover:bg-transparent hover:text-accent"}`}>
      {following ? "Following" : "Follow"}
    </button>
  );
}
