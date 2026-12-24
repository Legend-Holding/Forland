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
  // The brochure links used to point at files that never existed (404); keep any shared links working.
  async redirects() {
    return ['/brochures/forland-h7.pdf', '/brochures/forland-l5.pdf'].map((source) => ({
      source,
      destination: '/brochures/forland-h7-l5-cargo-truck-brochure.pdf',
      permanent: true,
    }));
  },
  // Enable compression for better performance
  compress: true,
  // SEO-friendly trailing slash
  trailingSlash: false,
};

export default nextConfig;
