import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.legendholding.com',
        pathname: '/images/**',
      },
    ],
  },
  // Enable compression for better performance
  compress: true,
  // SEO-friendly trailing slash
  trailingSlash: false,
};

export default nextConfig;
