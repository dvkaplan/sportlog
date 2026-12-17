"use client";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { useUser } from "./use-user";

// Turns a database refusal into a sentence a person can act on. The database is what enforces
// the rules (supabase/phase-42-safety.sql); this only words the result.
export function explain(error: { message?: string; code?: string } | null | undefined, fallback = "That did not save. Please try again."): string {
  const msg = error?.message ?? "";
  if (/language that is not allowed|posting too fast|today's limit/i.test(msg)) return msg;
  if (/banned cannot/i.test(msg)) return "This account can no longer post on Sportlog.";
  if (error?.code === "42501" || /row-level security/i.test(msg)) return "You are not allowed to do that. Try signing in again.";
  if (error?.code === "23514") return "That is too long, or in a form we can't accept.";
  return fallback;
}

// The people the signed-in user has blocked. One request per visit, shared by every part of the
// page that hides blocked people's posts.
let cache: Set<string> | null = null;
let cacheFor: string | null = null;
let pending: Promise<Set<string>> | null = null;
const EVENT = "sportlog:blocks";
const announce = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT)); };

function fetchBlocks(userId: string): Promise<Set<string>> {
  if (cache && cacheFor === userId) return Promise.resolve(cache);
  if (!pending || cacheFor !== userId) {
    cacheFor = userId;
    cache = null;
    pending = Promise.resolve(supabase.from("user_blocks").select("blocked_id").eq("blocker_id", userId).limit(2000))
      .then(({ data }) => { cache = new Set(((data ?? []) as { blocked_id: string }[]).map((r) => r.blocked_id)); return cache; })
      .catch(() => { cache = new Set<string>(); return cache; });
  }
  return pending;
}

export function useBlocked() {
  const { userId, ready } = useUser();
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  useEffect(() => {
    let alive = true;
    (userId ? fetchBlocks(userId) : Promise.resolve(new Set<string>())).then((s) => { if (alive) setBlocked(new Set(s)); });
    const on = () => { if (alive && cache && cacheFor === userId) setBlocked(new Set(cache)); };
    window.addEventListener(EVENT, on);
    return () => { alive = false; window.removeEventListener(EVENT, on); };
  }, [userId]);

  async function block(id: string) {
    if (!userId || id === userId) return false;
    const { error } = await supabase.from("user_blocks").insert({ blocker_id: userId, blocked_id: id });
    if (error && error.code !== "23505") return false;
    (cache ??= new Set()).add(id); cacheFor = userId; announce();
    return true;
  }
  async function unblock(id: string) {
    if (!userId) return false;
    const { error } = await supabase.from("user_blocks").delete().match({ blocker_id: userId, blocked_id: id });
    if (error) return false;
    cache?.delete(id); announce();
    return true;
  }
  return { blocked, block, unblock, userId, ready };
}

// Whether the signed-in user is a moderator. The database decides what an admin may do; this
// only decides whether to show the admin link and page.
export function useIsAdmin() {
  const { userId, ready } = useUser();
  const [admin, setAdmin] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    if (!ready) return;
    Promise.resolve(userId ? supabase.from("admins").select("user_id").eq("user_id", userId).maybeSingle() : { data: null })
      .then(({ data }) => { if (alive) setAdmin(!!data); })
      .catch(() => { if (alive) setAdmin(false); });
    return () => { alive = false; };
  }, [userId, ready]);
  return { admin, userId, ready };
}

export const REPORT_REASONS: [string, string][] = [
  ["hate", "Hate or slurs"],
  ["harassment", "Harassment or threats"],
  ["sexual", "Sexual content"],
  ["spam", "Spam or scam"],
  ["other", "Something else"],
];
export type ReportKind = "review_game" | "review_entity" | "review_comment" | "thread_comment" | "debate" | "list" | "user";
