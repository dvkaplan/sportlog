"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { display, meta, action } from "@/components/editorial";
import { useBlocked } from "@/lib/safety";
import { ago, describe, type NotificationRow } from "@/lib/notifications";

export default function NotificationsPage() {
  const [userId, setUserId] = useState<string | null | undefined>(undefined); // undefined while checking
  const [rows, setRows] = useState<NotificationRow[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const { blocked } = useBlocked();

  useEffect(() => {
    let live = true;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id ?? null;
      if (!live) return;
      setUserId(uid);
      if (!uid) return;
      const { data } = await supabase.from("notifications")
        .select("id, actor_id, kind, href, created_at, read_at")
        .eq("user_id", uid).order("created_at", { ascending: false }).limit(100);
      const list = (data ?? []) as NotificationRow[];
      if (!live) return;
      setRows(list);
      const ids = [...new Set(list.map((r) => r.actor_id))];
      if (ids.length) {
        const { data: ps } = await supabase.from("profiles").select("id, username").in("id", ids);
        if (live) setNames(Object.fromEntries((ps ?? []).map((p) => [String(p.id), String(p.username)])));
      }
      // Opening this page counts as reading them. The rows on screen keep their "New" mark until the next visit.
      if (list.some((r) => !r.read_at)) {
        await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", uid).is("read_at", null);
      }
    })();
    return () => { live = false; };
  }, []);

  async function clearAll() {
    if (!userId) return;
    setRows([]);
    await supabase.from("notifications").delete().eq("user_id", userId);
  }

  const shown = (rows ?? []).filter((r) => !blocked.has(r.actor_id));

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-5xl leading-none tracking-tight" style={display}>Notifications</h1>
          {shown.length > 0 && <button type="button" onClick={clearAll} className={action}>Clear all</button>}
        </div>

        {userId === null && (
          <p className="mt-8 text-sm text-zinc-300"><Link href="/auth" className="text-accent hover:underline">Sign in</Link> to see who followed you, liked your reviews and replied to you.</p>
        )}
        {userId && rows === null && <p className={`mt-8 ${meta}`}>Loading</p>}
        {userId && rows !== null && shown.length === 0 && (
          <p className="mt-8 text-sm text-zinc-300">Nothing yet. When someone follows you, likes or comments on a review, or replies to you in a debate, it shows up here.</p>
        )}

        <ol className="mt-6 border-t border-zinc-700">
          {shown.map((r) => {
            const name = names[r.actor_id];
            const href = r.kind === "follow" && name ? `/u/${name}` : r.href;
            return (
              <li key={r.id} className="border-b border-zinc-800">
                <Link href={href} className="group flex items-baseline justify-between gap-5 py-4">
                  <span className="min-w-0 text-sm leading-snug text-zinc-100">
                    <span className="font-semibold transition group-hover:text-accent">{name ? `@${name}` : "Someone"}</span>{" "}
                    <span className="text-zinc-300">{describe(r.kind)}</span>
                  </span>
                  <span className={`shrink-0 ${meta}`}>
                    {!r.read_at && <span className="mr-3 text-accent">New</span>}
                    {ago(r.created_at)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </main>
  );
}
