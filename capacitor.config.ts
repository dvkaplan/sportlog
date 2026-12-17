import type { CapacitorConfig } from "@capacitor/cli";

// The iPhone app is a native shell around the live site. The site notices it is inside the app
// (the "SportlogApp" marker below) and switches to its app layout: bottom tab bar, no website
// header or footer. native/www holds the two pages that ship inside the app itself.
const config: CapacitorConfig = {
  appId: "com.sportlogapp.app",
  appName: "Sportlog",
  webDir: "native/www",
  appendUserAgent: "SportlogApp",
  backgroundColor: "#0e1116",
  server: {
    url: "https://www.sportlogapp.com",
    errorPath: "offline.html", // shown when the phone has no connection
  },
  ios: {
    contentInset: "never",     // the page handles the notch and home bar itself (see globals.css)
    scheme: "Sportlog",
  },
  plugins: {
    PushNotifications: { presentationOptions: ["badge", "sound", "alert"] },
  },
};

export default config;
