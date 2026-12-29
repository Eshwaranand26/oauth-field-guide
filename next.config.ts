import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Library guides are JSON files read at request/build time.
  outputFileTracingIncludes: {
    "/**": ["./data/**/*.json"],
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
