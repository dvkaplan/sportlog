import "server-only";
import http2 from "node:http2";
import { createPrivateKey, sign } from "node:crypto";

// Sends notifications to iPhones through Apple's push service.
// Needs three settings on the server: APNS_KEY (the contents of the .p8 key file), APNS_KEY_ID and APNS_TEAM_ID.
export const APNS_TOPIC = "com.sportlogapp.app"; // the app's bundle id
const HOSTS = { production: "https://api.push.apple.com", sandbox: "https://api.sandbox.push.apple.com" } as const;
export type ApnsEnv = keyof typeof HOSTS;

export const apnsReady = () => !!(process.env.APNS_KEY && process.env.APNS_KEY_ID && process.env.APNS_TEAM_ID);

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

// Apple accepts the same sign-in token for up to an hour and objects to a new one more often than every
// 20 minutes, so one is kept for 45 minutes.
let cached: { token: string; made: number } | null = null;
export function providerToken(now = Date.now()) {
  if (cached && now - cached.made < 45 * 60_000) return cached.token;
  const pem = (process.env.APNS_KEY ?? "").replace(/\\n/g, "\n").trim();
  const key = createPrivateKey(pem);
  const head = b64url(JSON.stringify({ alg: "ES256", kid: process.env.APNS_KEY_ID }));
  const body = b64url(JSON.stringify({ iss: process.env.APNS_TEAM_ID, iat: Math.floor(now / 1000) }));
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key, dsaEncoding: "ieee-p1363" });
  cached = { token: `${head}.${body}.${b64url(sig)}`, made: now };
  return cached.token;
}

export type Push = { token: string; title: string; body: string; href: string };
export type PushResult = { token: string; ok: boolean; status: number; reason: string };

/** Sends a batch over one connection to one of Apple's two services. Never throws; failures come back as results. */
export function sendPushes(env: ApnsEnv, pushes: Push[]): Promise<PushResult[]> {
  if (pushes.length === 0) return Promise.resolve([]);
  // The override exists for tests only: "live address,test address".
  const override = process.env.APNS_HOST_OVERRIDE?.split(",");
  const host = override ? (env === "production" ? override[0] : override[1] ?? override[0]) : HOSTS[env];
  return new Promise((resolve) => {
    // One slot per push, filled in as answers arrive, so results line up with the input order.
    const results: (PushResult | undefined)[] = pushes.map(() => undefined);
    const fail = (i: number, reason: string): PushResult => ({ token: pushes[i].token, ok: false, status: 0, reason });
    let auth: string;
    try { auth = providerToken(); } catch (e) {
      return resolve(pushes.map((_, i) => fail(i, `key: ${(e as Error).message}`)));
    }
    const client = http2.connect(host);
    let settled = false;
    const finish = (why: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { client.close(); } catch { /* already closed */ }
      resolve(results.map((r, i) => r ?? fail(i, why)));
    };
    const timer = setTimeout(() => finish("timeout"), 8000);
    client.on("error", (e) => finish(`connection: ${e.message}`));

    let open = pushes.length;
    pushes.forEach((p, i) => {
      const req = client.request({
        ":method": "POST", ":path": `/3/device/${p.token}`,
        authorization: `bearer ${auth}`, "apns-topic": APNS_TOPIC, "apns-push-type": "alert", "apns-priority": "10",
        "apns-expiration": String(Math.floor(Date.now() / 1000) + 86400), "content-type": "application/json",
      });
      let status = 0, text = "";
      req.on("response", (h) => { status = Number(h[":status"]) || 0; });
      req.setEncoding("utf8");
      req.on("data", (d) => { text += d; });
      const done = (reason?: string) => {
        if (results[i]) return;
        let why = reason ?? "";
        if (!why && text) { try { why = String(JSON.parse(text).reason ?? ""); } catch { why = text.slice(0, 80); } }
        results[i] = { token: p.token, ok: status === 200, status, reason: why };
        if (--open === 0) finish("");
      };
      req.on("end", () => done());
      req.on("error", (e) => done(`request: ${e.message}`));
      req.end(JSON.stringify({ aps: { alert: { title: p.title, body: p.body }, sound: "default" }, href: p.href }));
    });
  });
}
