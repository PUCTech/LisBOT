import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // O selo do Next.js (só no `npm run dev`) fica no canto inferior direito:
  // no esquerdo, ele cobria o rodapé da barra lateral.
  devIndicators: { position: "bottom-right" },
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
