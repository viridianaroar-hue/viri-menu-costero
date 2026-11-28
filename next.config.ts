import type { NextConfig } from "next";

const supabaseHost = process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).hostname : undefined;

/**
 * PAGES_EXPORT=1 genera una copia estática (GitHub Pages) con `scripts/pages/build-pages.mjs`.
 * No afecta a Vercel: sin esa variable la configuración es la de siempre.
 */
const isPagesExport = process.env.PAGES_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(isPagesExport && {
    output: "export",
    basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
    trailingSlash: true,
  }),
  // La exportación estática no admite Cache Components (PPR): solo se activa fuera de Pages.
  cacheComponents: !isPagesExport,
  partialPrefetching: !isPagesExport,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: isPagesExport
    ? { unoptimized: true }
    : {
        formats: ["image/avif", "image/webp"],
        deviceSizes: [360, 480, 640, 828, 1080, 1280, 1920],
        localPatterns: [{ pathname: "/api/files/**" }, { pathname: "/images/**" }],
        remotePatterns: supabaseHost
          ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
          : [],
      },
  ...(!isPagesExport && { headers: securityHeaders }),
};

async function securityHeaders() {
  return [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Permite cámara y WebXR solo para este sitio (necesario para AR).
        { key: "Permissions-Policy", value: "camera=(self), xr-spatial-tracking=(self), microphone=(), geolocation=()" },
      ],
    },
    {
      source: "/admin/:path*",
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "X-Frame-Options", value: "DENY" }],
    },
    {
      source: "/vendor/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
    {
      source: "/models/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
    },
  ];
}

export default nextConfig;
