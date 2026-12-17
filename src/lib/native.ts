import { supabase } from "@/lib/supabase";

// Helpers for when the site is running inside the Sportlog iPhone app.
// The app adds "SportlogApp" to the browser's name (see capacitor.config.ts).
// The shell also puts a bridge object on the page; that is checked too, in case the marker is missing.
type Bridge = { isNativePlatform?: () => boolean };
export function inApp() {
  if (typeof window === "undefined") return false;
  if (navigator.userAgent.includes("SportlogApp")) return true;
  const bridge = (window as unknown as { Capacitor?: Bridge }).Capacitor;
  try { return !!bridge?.isNativePlatform?.(); } catch { return false; }
}

/** A light tap you can feel, on phones that support it. Does nothing on the website. */
export async function tap() {
  if (!inApp()) return;
  try {
    const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch { /* no haptics on this device */ }
}

/** Opens the phone's share sheet for the current page. Falls back to the browser's own, then to copying the link. */
export async function sharePage(): Promise<"shared" | "copied" | "none"> {
  const url = window.location.href;
  const title = document.title.replace(/: Sportlog$|^Sportlog: /, "") || "Sportlog";
  try {
    if (inApp()) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title, url });
      return "shared";
    }
    if (navigator.share) { await navigator.share({ title, url }); return "shared"; }
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch { return "none"; } // the person closed the sheet
}

// Push notifications. The phone gives the app a token, which is saved against the signed-in account
// (supabase/phase-50-push.sql). The site's /api/push then uses it to reach this phone.
const TOKEN_KEY = "sportlog-push-token";
let listening = false;
let registeredFor: string | null = null;

/** Call when someone is signed in inside the app. Asks for permission the first time, then registers the phone. */
export async function setupPush(userId: string, open: (href: string) => void) {
  if (!inApp() || registeredFor === userId) return;
  registeredFor = userId;
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    if (!listening) {
      listening = true;
      await PushNotifications.addListener("registration", async (t) => {
        try { localStorage.setItem(TOKEN_KEY, t.value); } catch { /* storage can be unavailable */ }
        await supabase.rpc("register_device", { device_token: t.value });
      });
      // Tapping a notification opens the thing it is about.
      await PushNotifications.addListener("pushNotificationActionPerformed", (a) => {
        const href = (a.notification?.data as { href?: unknown } | undefined)?.href;
        if (typeof href === "string" && href.startsWith("/") && !href.startsWith("//")) open(href);
      });
    }
    let state = (await PushNotifications.checkPermissions()).receive;
    if (state === "prompt" || state === "prompt-with-rationale") state = (await PushNotifications.requestPermissions()).receive;
    if (state === "granted") await PushNotifications.register();
  } catch { registeredFor = null; } // not available (for example in a browser): carry on without push
}

/** Call before signing out inside the app, so this phone stops getting the account's notifications. */
export async function forgetPush() {
  registeredFor = null;
  if (!inApp()) return;
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) { await supabase.rpc("unregister_device", { device_token: token }); localStorage.removeItem(TOKEN_KEY); }
  } catch { /* best effort */ }
}

/** Clears this app's notifications from the phone's notification list, once they have been seen in the app. */
export async function clearDelivered() {
  if (!inApp()) return;
  try { const { PushNotifications } = await import("@capacitor/push-notifications"); await PushNotifications.removeAllDeliveredNotifications(); } catch { /* nothing to clear */ }
}
