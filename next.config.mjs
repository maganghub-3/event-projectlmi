/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    // Upload KTP + dokumen legal penyelenggara melewati proxy (default 10MB).
    proxyClientMaxBodySize: "20mb",
    // Dashboard memakai guard sesi sisi klien yang sengaja tidak merender
    // child saat validasi, jadi validasi instant dijalankan hanya pada segmen
    // yang secara eksplisit memilikinya.
    instantInsights: {
      validationLevel: "manual-warning",
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  async rewrites() {
    // Saat development lokal tanpa DATABASE_URL, teruskan /api/* ke server backend
    // agar frontend bisa langsung diuji tanpa perlu PostgreSQL lokal.
    // Di produksi atau jika DATABASE_URL tersedia, rute /api/* lokal yang melayani.
    const shouldProxyApi =
      process.env.NODE_ENV === "development" && !process.env.DATABASE_URL;
    if (!shouldProxyApi) return [];

    const apiTarget = (
      process.env.API_PROXY_TARGET || "https://event.lmizakat.id"
    ).replace(/\/$/, "");

    return {
      beforeFiles: [
        {
          source: "/api/:path*",
          destination: `${apiTarget}/api/:path*`,
        },
      ],
    };
  },
  async redirects() {
    return [
      {
        source: "/organizer/daftar",
        destination: "/penyelenggara/daftar",
        permanent: false,
      },
      {
        source: "/organizer/daftar/:path*",
        destination: "/penyelenggara/daftar/:path*",
        permanent: false,
      },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "event.lmizakat.id" },
    ],
  },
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
