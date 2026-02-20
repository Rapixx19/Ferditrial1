//@ts-check

const { composePlugins, withNx } = require('@nx/next');
const createNextIntlPlugin = require('next-intl/plugin');

/**
 * @type {import('@nx/next/plugins/with-nx').WithNxOptions}
 **/
const nextConfig = {
  // Use this to set Nx-specific options
  // See: https://nx.dev/recipes/next/next-config-setup
  nx: {},
  // App Router configuration
  reactStrictMode: true,
  // Enable standalone output for Docker deployment
  output: 'standalone',
  // Disable static generation for error pages to avoid Html import issues
  // Security headers
  async headers() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    const wsUrl = apiUrl.replace(/^http/, 'ws');
    const isDev = process.env.NODE_ENV !== 'production';
    // Only allow unsafe-eval in development (needed for Next.js Fast Refresh / source maps)
    const scriptSrc = isDev ? `'self' 'unsafe-eval' 'unsafe-inline'` : `'self' 'unsafe-inline'`;
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'Content-Security-Policy',
            value: `default-src 'self'; script-src ${scriptSrc}; style-src 'self' 'unsafe-inline'; connect-src 'self' ${apiUrl} ${wsUrl}; img-src 'self' data: https:; font-src 'self';`,
          },
        ],
      },
    ];
  },
};

// Create next-intl plugin with path to request configuration
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const plugins = [
  // Add more Next.js plugins to this list if needed.
  withNx,
];

// Apply withNextIntl after composing other plugins
module.exports = withNextIntl(composePlugins(...plugins)(nextConfig));
