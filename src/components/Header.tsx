"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Header() {
  const [userId, setUserId] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const pathname = usePathname();

  async function loadProfile(uid: string | null) {
    if (!uid) {
      setUsername(null);
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", uid)
      .maybeSingle();
    setUsername(data?.username ?? null);
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const uid = data.user?.id ?? null;
      setUserId(uid);
      loadProfile(uid);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const uid = session?.user?.id ?? null;
      setUserId(uid);
      loadProfile(uid);
    });
    return () => sub.subscription.unsubscribe();
  }, [pathname]);

  return (
    <header className="border-b border-zinc-800 bg-zinc-950">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-4">
        <Link href="/" className="text-2xl leading-none tracking-tight text-zinc-100" style={{ fontFamily: "var(--font-display), Georgia, serif" }}>
          Sport<span className="text-accent">log</span>
        </Link>
        <nav className="order-3 flex w-full gap-6 text-sm sm:order-none sm:w-auto sm:flex-1">
          {([["/recent", "Recent Games"], ["/lists", "Lists"], ["/debates", "Debates"], ["/search", "Search"], ["/leagues", "Leagues"]] as const).map(([href, text]) => (
            <Link key={href} href={href} className={`transition hover:text-accent ${pathname === href || pathname.startsWith(`${href}/`) ? "text-accent" : "text-zinc-100"}`}>
              {href === "/recent" ? <>Recent<span className="hidden sm:inline"> Games</span></> : text}
            </Link>
          ))}
        </nav>
        {userId ? (
          <div className="flex items-center gap-3 text-sm">
            {username ? (
              <Link href={`/u/${username}`} className="text-zinc-100 hover:text-accent">@{username}</Link>
            ) : (
              <Link
                href="/username"
                className="rounded bg-accent/10 px-3 py-1 text-accent transition hover:bg-accent/20"
              >
                Pick a username
              </Link>
            )}
            <button
              onClick={() => supabase.auth.signOut()}
              className="rounded border border-zinc-700 px-3 py-1 transition hover:border-accent"
            >
              Sign out
            </button>
          </div>
        ) : (
          <Link
            href="/auth"
            className="rounded bg-accent px-4 py-1.5 text-sm font-semibold text-zinc-950 transition hover:bg-accent"
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}