import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Public API: thehumantext.com/v1/... is served by Convex HTTP actions
  async rewrites() {
    const site = process.env.NEXT_PUBLIC_CONVEX_SITE_URL;
    return site ? [{ source: "/v1/:path*", destination: `${site}/v1/:path*` }] : [];
  },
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
