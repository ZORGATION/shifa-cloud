import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // يسمح بتشغيل نسخة تطوير منفصلة (NEXT_DIST_DIR=.next-dev) من غير ما تلمس البناء الأساسي
  distDir: process.env.NEXT_DIST_DIR || '.next',
  transpilePackages: ['@shifa/shared', '@shifa/db'],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
