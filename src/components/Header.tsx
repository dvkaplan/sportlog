"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Header() {
  const [userId, setUserId] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const [unread, setUnread] = useState(0);
  const pathname = usePathname();

  async function loadProfile(uid: string | null) {
    if (!uid) {
      setUsername(null);
      setAdmin(false);
      setUnread(0);
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", uid)
      .maybeSingle();
    setUsername(data?.username ?? null);
    // Moderators get a link to the review queue. The database decides who is one.
    const { data: adm } = await supabase.from("admins").select("user_id").eq("user_id", uid).maybeSingle();
    setAdmin(!!adm);
    // How many notifications are waiting. Checked again on every page change.
    const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", uid).is("read_at", null);
    setUnread(pathname === "/notifications" ? 0 : count ?? 0);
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
    <header className="web-only border-b border-zinc-800 bg-zinc-950">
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
          <div className="flex items-center gap-5 text-sm">
            {username ? (
              <>
                {admin && <Link href="/admin" className="text-accent hover:text-zinc-100">Admin</Link>}
                <Link href="/notifications" className={`transition hover:text-accent ${pathname === "/notifications" ? "text-accent" : "text-zinc-100"}`}>
                  Alerts{unread > 0 && <span className="ml-1.5 font-semibold text-accent">{unread > 99 ? "99+" : unread}</span>}
                </Link>
                <Link href={`/u/${username}`} className="text-zinc-100 hover:text-accent">@{username}</Link>
              </>
            ) : (
              <Link
                href="/username"
                className="border-b border-accent pb-0.5 text-accent transition hover:text-zinc-100"
              >
                Pick a username
              </Link>
            )}
            <button
              onClick={() => supabase.auth.signOut()}
              className="text-zinc-300 transition hover:text-accent"
            >
              Sign out
            </button>
          </div>
        ) : (
          <Link
            href="/auth"
            className="bg-accent px-4 py-1.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-100"
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}