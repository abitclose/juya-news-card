import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  typedRoutes: false,
  // Portable one-click package: emit a self-contained server bundle (.next/standalone).
  output: 'standalone',
  // Keep Playwright external so the traced standalone node_modules always contains it.
  serverExternalPackages: ['playwright', 'playwright-core'],
};

export default nextConfig;
