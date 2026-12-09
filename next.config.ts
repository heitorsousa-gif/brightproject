import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // .next/standalone: servidor enxuto usado pelo Dockerfile (Cloud Run ou servidor próprio).
  // No Netlify o adaptador cuida disso sozinho.
  ...(process.env.NETLIFY ? {} : { output: "standalone" as const }),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    // a reserva de Chromebooks agora fica dentro de Plataformas
    return [{ source: "/chromebooks", destination: "/plataformas", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
