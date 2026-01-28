import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://127.0.0.1:8080/api/:path*", // Proxy to Backend
      },
      {
        source: "/ws",
        destination: "http://127.0.0.1:8080/ws", // Proxy to Backend WS
      }
    ];
  },
};

export default nextConfig;
