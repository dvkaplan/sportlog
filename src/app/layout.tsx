import type { Metadata, Viewport } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AppChrome from "@/components/AppChrome";
import { Instrument_Serif } from "next/font/google";
import { SITE_URL } from "@/lib/site";

const display = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--font-display" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Sportlog: Your life in sports",
  description: "Rate, review, and rank every game ever played.",
};

// viewport-fit lets the iPhone app draw behind the notch and home bar; globals.css adds the padding back.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0e1116" };

// Runs before the page paints. Inside the iPhone app it switches on the app layout (see globals.css).
// Two signs are checked, either is enough: the "SportlogApp" marker in the browser's name, and the bridge
// object the app shell puts on the page before anything else runs.
const APP_FLAG = `(function(){try{var c=window.Capacitor;if(navigator.userAgent.indexOf("SportlogApp")>-1||(c&&c.isNativePlatform&&c.isNativePlatform()))document.documentElement.classList.add("in-app")}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={display.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: APP_FLAG }} />
      </head>
      <body className="bg-zinc-950 text-zinc-100 antialiased">
        <Header />
        <AppChrome />
        {children}
        <Footer />
      </body>
    </html>
  );
}