import type { NextConfig } from "next";

// Which build this is: the commit on Vercel, "dev" on a computer. Baked into the page and stamped on every
// answer of /api, so an open page from an older build notices a new one and reloads itself (src/app/lib/api.ts).
const BUILD_VERSION = process.env.VERCEL_GIT_COMMIT_SHA || "dev";

const nextConfig: NextConfig = {
  env: { BUILD_VERSION },
  headers() {
    return [{ source: "/api/:path*", headers: [{ key: "x-build", value: BUILD_VERSION }] }];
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
