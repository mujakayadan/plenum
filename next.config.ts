import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.EVP_CONTAINER === "1" ? { output: "standalone" as const } : {}),
  typedRoutes: true,
  serverExternalPackages: ["postgres"],
  poweredByHeader: false,
};

export default nextConfig;
