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
