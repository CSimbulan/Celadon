import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Mongoose must run as a normal Node module, not bundled.
  serverExternalPackages: ["mongoose"],
  experimental: {
    // Off: `next dev` restarting on the Turbopack cache an earlier run saved in .next (another
    // dev server's, or an e2e run's) can send every page into a reload loop, "HMR hash mismatch"
    // on Next's own entry chunk (vercel/next.js#100267, open in 16.4). It also kept .next growing
    // past 1 GB. Each dev start now compiles pages fresh on first visit instead.
    turbopackFileSystemCacheForDev: false,
  },
  // Safety headers on every response. A full Content-Security-Policy would need nonces for
  // Next's inline scripts; for now it only stops other sites framing us.
  async headers() {
    const security = [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    if (process.env.NODE_ENV === "production") {
      // Browsers then use HTTPS only for two years (they ignore this over plain HTTP).
      security.push({
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains",
      });
    }
    return [{ source: "/:path*", headers: security }];
  },
};

export default nextConfig;
