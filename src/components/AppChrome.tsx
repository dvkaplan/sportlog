"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { clearDelivered, forgetPush, inApp, setupPush, sharePage, tap } from "@/lib/native";

// What the iPhone app shows instead of the website's header and footer: a slim bar on top and a tab bar
// at the bottom. It is always in the page but hidden by globals.css unless the page is running inside the app,
// so nothing flickers while the page loads.
const TABS = [
  { href: "/", label: "Home", match: (p: string) => p === "/" },
  { href: "/recent", label: "Games", match: (p: string) => p.startsWith("/recent") || p.startsWith("/game") || p.startsWith("/seasons") },
  { href: "/lists", label: "Lists", match: (p: string) => p.startsWith("/lists") },
  { href: "/debates", label: "Debates", match: (p: string) => p.startsWith("/debates") },
] as const;
const ROOTS = ["/", "/recent", "/lists", "/debates", "/profile", "/auth"];

export default function AppChrome() {
  const pathname = usePathname();
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!inApp()) return;
    // Normally layout.tsx has already switched the app layout on before the page painted. This is the safety net.
    document.documentElement.classList.add("in-app");
    // Inside the app the page should not zoom when a text box is tapped.
    document.querySelector('meta[name="viewport"]')?.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover");
    let live = true;
    async function load() {
      const { data } = await supabase.auth.getUser();
      const uid = data.user?.id ?? null;
      if (!live) return;
      setSignedIn(!!uid);
      if (!uid) { setUnread(0); return; }
      setupPush(uid, (href) => router.push(href));
      if (pathname === "/notifications") clearDelivered();
      const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", uid).is("read_at", null);
      if (live) setUnread(pathname === "/notifications" ? 0 : count ?? 0);
    }
    load();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT") forgetPush(); load(); });
    // Coming back to the app after a while: check for new notifications.
    const onShow = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onShow);
    return () => { live = false; sub.subscription.unsubscribe(); document.removeEventListener("visibilitychange", onShow); };
  }, [pathname, router]);

  const youHref = signedIn ? "/profile" : "/auth";
  const youOn = pathname.startsWith("/profile") || pathname.startsWith("/auth") || pathname.startsWith("/username");
  const tab = (on: boolean) => `flex flex-1 flex-col items-center justify-center gap-1 pt-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] ${on ? "text-accent" : "text-zinc-400"}`;
  const mark = (on: boolean) => `h-px w-5 ${on ? "bg-accent" : "bg-transparent"}`;
  const small = "text-[11px] font-semibold uppercase tracking-[0.14em]";

  return (
    <>
      <div className="app-only app-top fixed inset-x-0 top-0 z-50 border-b border-zinc-800 bg-zinc-950">
        <div className="grid h-12 grid-cols-[1fr_auto_1fr] items-center px-4">
          <div className="flex items-center gap-4">
            {!ROOTS.includes(pathname) && (
              <button type="button" onClick={() => { tap(); router.back(); }} className={`${small} py-2 text-zinc-200`}>Back</button>
            )}
            <button type="button" onClick={() => { tap(); sharePage(); }} className={`${small} py-2 text-zinc-200`}>Share</button>
          </div>
          <Link href="/" className="text-2xl leading-none tracking-tight text-zinc-100" style={{ fontFamily: "var(--font-display), Georgia, serif" }}>
            Sport<span className="text-accent">log</span>
          </Link>
          <div className="flex items-center justify-end gap-4">
            <Link href="/search" onClick={() => tap()} className={`${small} py-2 ${pathname.startsWith("/search") ? "text-accent" : "text-zinc-200"}`}>Find</Link>
            <Link href="/notifications" onClick={() => tap()} className={`${small} py-2 ${pathname.startsWith("/notifications") ? "text-accent" : "text-zinc-200"}`}>
              Alerts{unread > 0 && <span className="ml-1 text-accent">{unread > 99 ? "99+" : unread}</span>}
            </Link>
          </div>
        </div>
      </div>

      <nav className="app-only app-bottom fixed inset-x-0 bottom-0 z-50 border-t border-zinc-800 bg-zinc-950" aria-label="Main">
        <div className="flex">
          {TABS.map((t) => {
            const on = t.match(pathname);
            return (
              <Link key={t.href} href={t.href} onClick={() => tap()} className={tab(on)} aria-current={on ? "page" : undefined}>
                <span className={mark(on)} />{t.label}
              </Link>
            );
          })}
          <Link href={youHref} onClick={() => tap()} className={tab(youOn)} aria-current={youOn ? "page" : undefined}>
            <span className={mark(youOn)} />You
          </Link>
        </div>
      </nav>
    </>
  );
}
