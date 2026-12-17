import type { NextConfig } from "next";

// Sent with every page and API answer.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },                    // files are only ever treated as the type we say they are
  { key: "X-Frame-Options", value: "DENY" },                              // the site cannot be shown inside another site's frame
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },   // other sites learn the site name, not the page someone was on
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" }, // the site never asks for these
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },           // always use a secure connection
];

// Content security policy: the list of places a page is allowed to load code from and send data to.
// If a bad script ever got onto a page, it could not be loaded from another site, and it could not send
// a signed-in person's session anywhere except Sportlog's own database.
const dev = process.env.NODE_ENV !== "production";
const dbOrigin = (() => { try { return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin; } catch { return ""; } })();
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,   // Next.js needs inline scripts to start a page
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data: blob:",                                  // photos and logos come from many sports sites
  "font-src 'self' data:",
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://en.wikipedia.org ${dbOrigin}${dev ? " ws: http://localhost:*" : ""}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(dev || dbOrigin.startsWith("http://") ? [] : ["upgrade-insecure-requests"]),
].join("; ");
securityHeaders.push({ key: "Content-Security-Policy", value: csp });

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
