import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Every page reads the DB and/or cookies per request — the app is fully
  // dynamic, so the cache-components model would only add Suspense constraints.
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
