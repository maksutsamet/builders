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
};

export default nextConfig;
