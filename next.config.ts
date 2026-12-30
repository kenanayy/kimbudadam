import type { NextConfig } from "next";

const isItchExport = process.env.ITCH_EXPORT === "1";

// Canlı 1v1 modu sunucu ister. itch.io paketinde kapalıdır; sitede geçici olarak
// kapatmak için NEXT_PUBLIC_MULTIPLAYER=0 ortam değişkenini vermek yeterlidir.
const multiplayerEnabled =
  !isItchExport && process.env.NEXT_PUBLIC_MULTIPLAYER !== "0";

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_MULTIPLAYER: multiplayerEnabled ? "1" : "0",
    // Şikayet formu Netlify Forms'a gider; itch.io paketinde yoktur
    NEXT_PUBLIC_FEEDBACK_URL: isItchExport ? "" : "/__forms.html",
  },
  // "*.server.ts" uzantılı API dosyaları itch.io paketine dahil edilmez
  pageExtensions: isItchExport ? ["tsx", "ts"] : ["tsx", "ts", "server.ts"],
  ...(isItchExport
    ? {
        output: "export",
        assetPrefix: "./",
      }
    : {}),
  turbopack: {
    rules: {
      // Yalnızca Tailwind girişi; *.module.css dosyaları Next.js'in kendi yolundan geçer
      "**/globals.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  ...(isItchExport
    ? {}
    : {
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                {
                  key: "X-Content-Type-Options",
                  value: "nosniff",
                },
                {
                  key: "Referrer-Policy",
                  value: "strict-origin-when-cross-origin",
                },
                {
                  key: "Permissions-Policy",
                  value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
                },
                {
                  key: "X-XSS-Protection",
                  value: "1; mode=block",
                },
              ],
            },
          ];
        },
      }),
};

export default nextConfig;
