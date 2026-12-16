"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/use-user";

export default function ListLikeButton({ listId }: { listId: string }) {
  const router = useRouter();
  const { userId } = useUser();
  const [count, setCount] = useState(0);
  const [liked, setLiked] = useState(false);

  useEffect(() => {
    let alive = true;
    supabase.from("list_likes").select("user_id").eq("list_id", listId).limit(5000).then(({ data }) => {
      if (!alive) return;
      setCount((data ?? []).length);
      setLiked(!!userId && (data ?? []).some((r) => r.user_id === userId));
    });
    return () => { alive = false; };
  }, [listId, userId]);

  async function toggle() {
    if (!userId) { router.push("/auth"); return; }
    const was = liked;
    setLiked(!was); setCount((c) => Math.max(0, c + (was ? -1 : 1)));
    const { error } = was
      ? await supabase.from("list_likes").delete().match({ list_id: listId, user_id: userId })
      : await supabase.from("list_likes").insert({ list_id: listId, user_id: userId });
    if (error && error.code !== "23505") { setLiked(was); setCount((c) => Math.max(0, c + (was ? 1 : -1))); }
  }

  return (
    <button type="button" onClick={toggle} aria-pressed={liked}
      className={`inline-flex items-center gap-2 text-xs uppercase tracking-[0.12em] transition hover:text-accent ${liked ? "text-accent" : "text-zinc-300"}`}>
      <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z" />
      </svg>
      <span>{count > 0 ? `${count} like${count === 1 ? "" : "s"}` : "Like this list"}</span>
    </button>
  );
}
