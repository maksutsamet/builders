import type { NextConfig } from "next";

// cacheComponents kapalı: tüm sayfalar ve API rotaları istek anında çalışsın
// (case kuralı: veri canlı toplanmalı, önceden kaydedilmiş çıktı kabul edilmiyor).
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: { unoptimized: true },
  // PDF fontları fonksiyon paketine dahil edilsin (Vercel'de public/ otomatik izlenmez)
  outputFileTracingIncludes: { "/api/kit/[id]/pdf": ["./public/fonts/**"] },
  serverExternalPackages: ["@react-pdf/renderer"],
};

export default nextConfig;
