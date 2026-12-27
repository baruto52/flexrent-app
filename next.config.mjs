/** @type {import('next').NextConfig} */

import withPWAInit from "next-pwa";

const withPWA = withPWAInit({

  dest: "public",

  register: true,

  skipWaiting: true,

  sw: "sw.js",

  disable:
    process.env.NODE_ENV ===
    "development",

  buildExcludes: [
    /middleware-manifest\.json$/,
  ],

  // Sprachkurs nicht für alle Besucher vorab laden
  publicExcludes: [
    "!noprecache/**/*",
    "!sprachkurs/**/*",
  ],
});

const nextConfig = {

  async redirects() {

    return [
      {
        source: "/almanca",
        destination: "/sprachkurs/index.html",
        permanent: false,
      },
    ];
  },

  eslint: {

    ignoreDuringBuilds: true,
  },

  typescript: {

    ignoreBuildErrors: true,
  },

  images: {

    remotePatterns: [

      {
        protocol: "https",

        hostname:
          "pobizaxvmxxgqfxwmhvq.supabase.co",
      },

      {
        protocol: "https",

        hostname:
          "**",
      },
    ],
  },
};

export default withPWA(
  nextConfig
);