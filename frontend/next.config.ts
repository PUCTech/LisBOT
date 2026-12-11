import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // O anexo (imagem ou PDF) vai no corpo da Server Action, que por padrão
  // aceita só 1 MB. 4 MB cabe o PDF de até 3 MB (limits.ts) e fica abaixo do
  // limite de 4,5 MB por requisição da Vercel.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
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
