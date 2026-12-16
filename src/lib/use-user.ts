"use client";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

// The signed-in user's id (null when signed out). `ready` turns true once we know either way.
export function useUser() {
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => { if (alive) { setUserId(data.user?.id ?? null); setReady(true); } });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { if (alive) { setUserId(session?.user?.id ?? null); setReady(true); } });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);
  return { userId, ready };
}
