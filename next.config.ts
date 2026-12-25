import type { NextConfig } from "next";

// Which build this is: the commit on Vercel, "dev" on a computer. Baked into the page and stamped on every
// answer of /api, so an open page from an older build notices a new one and reloads itself (src/app/lib/api.ts).
const BUILD_VERSION = process.env.VERCEL_GIT_COMMIT_SHA || "dev";

// Off for now (owner's word, 2026-12-22): without the stamp no open page reloads itself, older ones included.
// Set to true to bring the reload back.
const RELOAD_OPEN_PAGES = false;

const nextConfig: NextConfig = {
  env: { BUILD_VERSION },
  headers() {
    // The little pictures are kept by the browser for a day, then renewed behind the scenes. Without this it asks
    // for every one again each time, and a menu stands without its pictures for a moment.
    const icons = { source: "/icons/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=2592000" }] };
    if (!RELOAD_OPEN_PAGES) return [icons];
    return [icons, { source: "/api/:path*", headers: [{ key: "x-build", value: BUILD_VERSION }] }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
