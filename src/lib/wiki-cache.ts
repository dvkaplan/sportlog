import { NextResponse } from "next/server";
import { supabaseAdmin } from "./supabase-server";

// Keys are built from what a visitor typed into the address, and every new key becomes a stored row.
// So a key has to look like a name or an id and stay short, or it is turned away before anything is fetched or saved.
const MAX_KEY = 160;
const MAX_BODY = 400_000; // characters; nothing we cache is near this
const okKey = (k: string) => k.length <= MAX_KEY && /^[\p{L}\p{N}\p{M} .,'’´`()|_:;&#*!+\u00ad\u2021\/-]+$/u.test(k);

export async function cachedResponse(key: string, ttlDays: number, run: () => Promise<Response>) {
  if (!okKey(key)) return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    const { data } = await supabaseAdmin.from("wiki_cache").select("payload, fetched_at").eq("key", key).maybeSingle();
    if (data && Date.now() - new Date(data.fetched_at).getTime() < ttlDays * 86400000) {
      const p = data.payload as { status: number; body: unknown };
      return NextResponse.json(p.body, { status: p.status });
    }
  } catch { /* cache unavailable — fall through to live */ }
  const res = await run();
  const status = res.status;
  const body = await res.json().catch(() => ({ error: "unavailable" }));
  // Kept: answers and "no such page". Not kept: upstream failures and refused requests.
  if ((status === 200 || status === 404) && JSON.stringify(body).length <= MAX_BODY) {
    try { await supabaseAdmin.from("wiki_cache").upsert({ key, payload: { status, body }, fetched_at: new Date().toISOString() }); } catch { /* best effort */ }
  }
  return NextResponse.json(body, { status });
}