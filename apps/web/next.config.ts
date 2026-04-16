import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@marketpulse/shared", "@marketpulse/api"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion", "d3"],
  },
};

export default config;
