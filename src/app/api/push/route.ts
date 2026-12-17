import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";
import { apnsReady, sendPushes, type ApnsEnv, type Push } from "@/lib/apns";
import { describe, type NotificationKind } from "@/lib/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// The database pings this address whenever it saves a notification for someone who has a phone registered
// (supabase/phase-50-push.sql). The ping carries nothing. Everything that gets sent is read here from the
// database with the server key, and each notification can be claimed once, so calling this address from
// outside can neither invent a notification nor send one twice.
type Claimed = { id: string; user_id: string; actor_id: string; kind: NotificationKind; href: string };
type Device = { token: string; user_id: string; sandbox: boolean | null };

export async function POST() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !apnsReady()) return NextResponse.json({ ok: false, reason: "not set up" }, { status: 503 });

  const { data: claimed, error } = await supabaseAdmin.rpc("claim_pushes", { max_rows: 50 });
  if (error) { console.error("push: claim failed", error.message); return NextResponse.json({ ok: false }, { status: 500 }); }
  const rows = (claimed ?? []) as Claimed[];
  if (rows.length === 0) return NextResponse.json({ ok: true, sent: 0 });

  const [{ data: devs }, { data: people }] = await Promise.all([
    supabaseAdmin.from("device_tokens").select("token, user_id, sandbox").in("user_id", [...new Set(rows.map((r) => r.user_id))]),
    supabaseAdmin.from("profiles").select("id, username").in("id", [...new Set(rows.map((r) => r.actor_id))]),
  ]);
  const devices = (devs ?? []) as Device[];
  const name = new Map((people ?? []).map((p) => [String(p.id), String(p.username)]));

  const build = (d: Device, r: Claimed): Push => ({
    token: d.token, title: "Sportlog", href: r.href,
    body: `${name.has(r.actor_id) ? `@${name.get(r.actor_id)}` : "Someone"} ${describe(r.kind)}`,
  });
  const queue: { device: Device; push: Push }[] = [];
  for (const r of rows) for (const d of devices) if (d.user_id === r.user_id) queue.push({ device: d, push: build(d, r) });

  // A phone's token works with only one of Apple's two services: the live one for App Store and TestFlight
  // builds, the test one for builds run from Xcode. Until a token has been seen to work, try live, then test.
  let sent = 0;
  const dead = new Set<string>(), learned = new Map<string, boolean>();
  async function attempt(env: ApnsEnv, items: typeof queue) {
    const results = await sendPushes(env, items.map((i) => i.push));
    const retry: typeof queue = [];
    results.forEach((res, i) => {
      const item = items[i];
      if (res.ok) { sent++; if (item.device.sandbox === null) learned.set(item.device.token, env === "sandbox"); return; }
      const wrongService = res.reason === "BadDeviceToken" || res.reason === "BadEnvironmentKeyInToken";
      if (wrongService && item.device.sandbox === null && env === "production") retry.push(item);
      else if (res.status === 410 || res.reason === "Unregistered" || res.reason === "BadDeviceToken") dead.add(item.device.token);
      else console.error("push: not delivered", env, res.status, res.reason);
    });
    return retry;
  }
  const retry = await attempt("production", queue.filter((q) => q.device.sandbox !== true));
  await attempt("sandbox", [...queue.filter((q) => q.device.sandbox === true), ...retry]);

  for (const [token, sandbox] of learned) await supabaseAdmin.from("device_tokens").update({ sandbox }).eq("token", token);
  if (dead.size) await supabaseAdmin.from("device_tokens").delete().in("token", [...dead]); // the app was removed from that phone

  return NextResponse.json({ ok: true, sent });
}
