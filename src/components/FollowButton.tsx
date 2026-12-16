"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function FollowButton({
  entityType,
  entityId,
  entityName,
  quiet = false,
}: {
  entityType: "team" | "player" | "league" | "fighter" | "coach";
  entityId: string;
  entityName: string;
  quiet?: boolean; // outlined instead of filled, for pages that show many of these at once
}) {
  const [userId, setUserId] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      const uid = data.user?.id ?? null;
      setUserId(uid);
      if (!uid) return;
      const { data: row } = await supabase
        .from("follows")
        .select("id, is_favorite")
        .eq("user_id", uid)
        .eq("entity_type", entityType)
        .eq("entity_id", entityId)
        .maybeSingle();
      setFollowing(!!row);
      setFavorite(!!row?.is_favorite);
    })();
  }, [entityType, entityId]);

  async function toggleFollow() {
    if (!userId || busy) return;
    setBusy(true);
    setMsg(null);
    if (following) {
      await supabase
        .from("follows")
        .delete()
        .eq("user_id", userId)
        .eq("entity_type", entityType)
        .eq("entity_id", entityId);
      setFollowing(false);
      setFavorite(false);
    } else {
      await supabase
        .from("follows")
        .insert({ user_id: userId, entity_type: entityType, entity_id: entityId, entity_name: entityName });
      setFollowing(true);
    }
    setBusy(false);
  }

  async function toggleFavorite() {
    if (!userId || busy) return;
    setBusy(true);
    setMsg(null);
    if (!favorite) {
      const { count } = await supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("is_favorite", true);
      if ((count ?? 0) >= 4) {
        setMsg("You can have 4 favorites. Remove one first.");
        setBusy(false);
        return;
      }
    }
    await supabase
      .from("follows")
      .update({ is_favorite: !favorite })
      .eq("user_id", userId)
      .eq("entity_type", entityType)
      .eq("entity_id", entityId);
    setFavorite(!favorite);
    setBusy(false);
  }

  if (!userId) return null;
  const base = "border px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.15em] transition disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button onClick={toggleFollow} disabled={busy}
        className={`${base} ${following ? "border-zinc-600 text-zinc-100 hover:border-red-400 hover:text-red-400" : quiet ? "border-zinc-600 text-accent hover:border-accent" : "border-accent bg-accent text-zinc-950 hover:bg-transparent hover:text-accent"}`}>
        {following ? "Following" : "Follow"}
      </button>
      {following && (
        <button onClick={toggleFavorite} disabled={busy} title={favorite ? "Remove from favorites" : "Add to favorites (max 4)"}
          className={`${base} ${favorite ? "border-accent text-accent" : "border-zinc-600 text-zinc-300 hover:border-accent hover:text-accent"}`}>
          {favorite ? "Favorite" : "Add to favorites"}
        </button>
      )}
      {msg && <span className="text-xs text-accent">{msg}</span>}
    </div>
  );
}
