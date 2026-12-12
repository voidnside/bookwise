import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The marketing site is fully static — no per-request IO — but we keep the
  // cache-components model off to match the other apps in the workspace.
  cacheComponents: false,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
