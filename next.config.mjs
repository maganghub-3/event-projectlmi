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
