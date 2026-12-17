import type { NextConfig } from "next";

// Sent with every page and API answer.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },                    // files are only ever treated as the type we say they are
  { key: "X-Frame-Options", value: "DENY" },                              // the site cannot be shown inside another site's frame
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },   // other sites learn the site name, not the page someone was on
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" }, // the site never asks for these
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },           // always use a secure connection
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
