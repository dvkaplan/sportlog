"use client";
import { useState } from "react";
import Link from "next/link";
import UserFollowButton from "@/components/UserFollowButton";
import ReportButton from "@/components/ReportButton";
import { useBlocked } from "@/lib/safety";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;
const small = "text-xs uppercase tracking-[0.12em]";

export default function ProfileHeader({ userId, username, followers, following, ratings, lists }: { userId: string; username: string; followers: number; following: number; ratings: number; lists: number }) {
  const { userId: me, blocked, block, unblock } = useBlocked();
  const [fans, setFans] = useState(followers);
  const [busy, setBusy] = useState(false);
  const isBlocked = blocked.has(userId);
  const stats: [string, number][] = [["Ratings", ratings], ["Lists", lists], ["Followers", fans], ["Following", following]];
  async function toggleBlock() {
    if (busy) return;
    if (!isBlocked && !confirm(`Block @${username}? You will stop seeing their reviews and comments. They are not told.`)) return;
    setBusy(true);
    await (isBlocked ? unblock(userId) : block(userId));
    setBusy(false);
  }
  return (
    <header className="border-b border-zinc-700 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h1 className="text-5xl leading-none tracking-tight" style={display}>@{username}</h1>
        {me === userId
          ? <Link href="/profile" className="border border-zinc-600 px-5 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-100 transition hover:border-accent hover:text-accent">Your account</Link>
          : !isBlocked && <UserFollowButton targetId={userId} onChange={(d) => setFans((n) => Math.max(0, n + d))} />}
      </div>
      <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3">
        {stats.map(([label, n]) => (
          <div key={label}>
            <dd className="text-3xl leading-none text-zinc-100" style={display}>{n}</dd>
            <dt className="mt-1 text-[10px] uppercase tracking-[0.15em] text-zinc-400">{label}</dt>
          </div>
        ))}
      </dl>
      {me && me !== userId && (
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <button type="button" onClick={toggleBlock} disabled={busy} className={`${small} transition hover:text-accent disabled:opacity-50 ${isBlocked ? "text-accent" : "text-zinc-500"}`}>
            {isBlocked ? "Blocked. Unblock" : "Block"}
          </button>
          <ReportButton kind="user" id={userId} authorId={userId} />
        </div>
      )}
      {isBlocked && <p className="mt-3 text-sm text-zinc-400">You blocked this person, so their reviews and comments are hidden from you.</p>}
    </header>
  );
}
