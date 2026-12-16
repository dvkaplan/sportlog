"use client";
import { useState } from "react";
import Link from "next/link";
import { useUser } from "@/lib/use-user";
import UserFollowButton from "@/components/UserFollowButton";

const display = { fontFamily: "var(--font-display), Georgia, serif" } as const;

export default function ProfileHeader({ userId, username, followers, following, ratings, lists }: { userId: string; username: string; followers: number; following: number; ratings: number; lists: number }) {
  const { userId: me } = useUser();
  const [fans, setFans] = useState(followers);
  const stats: [string, number][] = [["Ratings", ratings], ["Lists", lists], ["Followers", fans], ["Following", following]];
  return (
    <header className="border-b border-zinc-700 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h1 className="text-5xl leading-none tracking-tight" style={display}>@{username}</h1>
        {me === userId
          ? <Link href="/profile" className="border border-zinc-600 px-5 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-zinc-100 transition hover:border-accent hover:text-accent">Your account</Link>
          : <UserFollowButton targetId={userId} onChange={(d) => setFans((n) => Math.max(0, n + d))} />}
      </div>
      <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3">
        {stats.map(([label, n]) => (
          <div key={label}>
            <dd className="text-3xl leading-none text-zinc-100" style={display}>{n}</dd>
            <dt className="mt-1 text-[10px] uppercase tracking-[0.15em] text-zinc-400">{label}</dt>
          </div>
        ))}
      </dl>
    </header>
  );
}
