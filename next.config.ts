import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["googleapis", "@leetnotion/leetcode-api"],
};

export default nextConfig;
