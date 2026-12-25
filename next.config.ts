import type { NextConfig } from "next";

// Which build this is: the commit on Vercel, "dev" on a computer. Baked into the page and stamped on every
// answer of /api, so an open page from an older build notices a new one and reloads itself (src/app/lib/api.ts).
const BUILD_VERSION = process.env.VERCEL_GIT_COMMIT_SHA || "dev";

// Off for now (owner's word, 2026-12-22): without the stamp no open page reloads itself, older ones included.
// Set to true to bring the reload back.
const RELOAD_OPEN_PAGES = false;

const OLD_HOST = "dragons-game-omega.vercel.app";
const NEW_ADDRESS = "https://heartlands.quest";

const nextConfig: NextConfig = {
  env: { BUILD_VERSION },
  redirects() {
    // The old address opens the new one, with the same path (promised to the players for the evening of 2026-12-25).
    // Not for /api and /_next: a page left open at the old address keeps working until it is loaded again.
    // Temporary (307), so browsers do not remember it forever and it can be switched off.
    return [{ source: "/:path((?!api/|_next/).*)", has: [{ type: "host", value: OLD_HOST }], destination: `${NEW_ADDRESS}/:path`, permanent: false }];
  },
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
