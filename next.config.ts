import type { NextConfig } from "next";

// Сайт живёт на GitHub Pages по адресу santstore1.github.io/catalog
const nextConfig: NextConfig = {
  output: "export", // собирается в обычные файлы (папка out), сервер не нужен
  basePath: "/catalog",
  trailingSlash: true,
  images: { unoptimized: true },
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
