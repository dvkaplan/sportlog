"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Activity } from "@/lib/community";
import { useUser } from "@/lib/use-user";
import { useBlocked } from "@/lib/safety";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export function ActivityRows({ items: all }: { items: Activity[] }) {
  const { blocked } = useBlocked();
  const items = all.filter((a) => !blocked.has(a.userId)); // posts from people you blocked are hidden
  return (
    <ol>
      {items.map((a) => {
        const reviewHref = `/review/${a.kind === "game" ? "g" : "e"}-${a.reviewId}`;
        return (
          <li key={a.key} className="border-b border-zinc-800 py-4">
            <div className="flex items-baseline gap-4 text-xs uppercase tracking-[0.12em]">
              {a.username
                ? <Link href={`/u/${a.username}`} className="text-zinc-100 transition hover:text-accent">@{a.username}</Link>
                : <span className="text-zinc-300">@Fan-{a.userId.slice(0, 4)}</span>}
              <span className="text-zinc-400">{a.review ? "reviewed" : "rated"}</span>
              <span className="ml-auto text-zinc-500">{ago(a.when)}</span>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-5">
              <div className="min-w-0">
                {a.href
                  ? <Link href={a.href} className="block truncate text-lg font-medium leading-tight transition hover:text-accent">{a.title}</Link>
                  : <span className="block truncate text-lg font-medium leading-tight">{a.title}</span>}
                {a.meta && <div className="mt-1 truncate text-[11px] uppercase tracking-[0.12em] text-zinc-400">{a.meta}</div>}
              </div>
              <span className="shrink-0 text-3xl leading-none text-accent" style={display}>{a.rating.toFixed(1)}</span>
            </div>
            {a.review && (
              <Link href={reviewHref} className="group mt-2 block">
                <p className="line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-zinc-300 transition group-hover:text-zinc-100">{a.review}</p>
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}

// Home page feed: what the people you follow have been rating, or everyone when you follow no one yet.
export default function ActivityFeed({ everyone }: { everyone: Activity[] }) {
  const { userId, ready } = useUser();
  const [tab, setTab] = useState<"friends" | "everyone">("everyone");
  const [friends, setFriends] = useState<Activity[] | null>(null);
  const [following, setFollowing] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    fetch(`/api/activity?follower=${userId}`).then((r) => r.json()).then((j) => {
      if (!alive) return;
      setFriends(j.items ?? []); setFollowing(j.following ?? 0);
      if ((j.items ?? []).length > 0) setTab("friends");
    }).catch(() => { if (alive) setFriends([]); });
    return () => { alive = false; };
  }, [userId]);

  const tabCls = (on: boolean) => `text-xs uppercase tracking-[0.15em] transition hover:text-accent ${on ? "border-b border-accent pb-0.5 text-accent" : "text-zinc-300"}`;
  const showFriends = tab === "friends" && !!userId;
  return (
    <section>
      <div className="flex items-baseline justify-between border-b border-zinc-700 pb-2">
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-100">New reviews</h2>
        <div className="flex gap-5">
          <button type="button" onClick={() => setTab("friends")} className={tabCls(showFriends || (tab === "friends" && !userId))}>Friends</button>
          <button type="button" onClick={() => setTab("everyone")} className={tabCls(tab === "everyone")}>Everyone</button>
        </div>
      </div>

      {tab === "friends" ? (
        !ready ? null
        : !userId ? <p className="border-b border-zinc-800 py-6 text-sm text-zinc-300"><Link href="/auth" className="text-accent hover:underline">Sign in</Link> and follow people to see what they are rating here.</p>
        : friends === null ? <p className="py-6 text-xs uppercase tracking-[0.15em] text-zinc-400">Loading…</p>
        : friends.length > 0 ? <ActivityRows items={friends} />
        : <p className="border-b border-zinc-800 py-6 text-sm text-zinc-300">
            {following === 0 ? "You are not following anyone yet. Tap a username anywhere on the site and press Follow." : "The people you follow have not rated anything yet."}
          </p>
      ) : everyone.length > 0 ? <ActivityRows items={everyone} /> : (
        <p className="border-b border-zinc-800 py-6 text-sm text-zinc-300">No reviews yet. Rate a game and yours will be the first one here.</p>
      )}
    </section>
  );
}
