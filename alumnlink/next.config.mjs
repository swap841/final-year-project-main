/**
 * FILE: next.config.mjs
 * PURPOSE: Next.js config — security headers (CSP now comes from middleware.ts with a per-request nonce),
 *          HSTS, frame/sniff/referrer/permissions policies, compression and immutable caching for hashed assets,
 *          and output: 'standalone' so the Dockerfile (optional) can run the app as one small container.
 * TYPE: config
 * CALLED BY: next dev / next build / next start
 * CALLS: none
 * EXPORTS: default nextConfig
 * CONTROL FLOW: 1. Next boots → 2. headers() applied to every response
 * SIZE: small
 */
import path from 'path';
import { fileURLToPath } from 'url';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Phase 4: `next build` also writes .next/standalone (server.js + the node_modules it needs) so the
  // optional Dockerfile can run the app anywhere. Vercel ignores it and deploys as before.
  output: 'standalone',
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
  poweredByHeader: false,
  compress: true,
  images: {
    // Avatars live in Supabase Storage or come from Google; next/image resizes them to WebP (AL-13).
    remotePatterns: [
      { protocol: 'https', hostname: '**.supabase.co' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // The Content-Security-Policy header is set per request in src/middleware.ts (nonce, AL-06).
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.razorpay.com")' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
        ],
      },
      {
        // Hashed build assets never change: cache them for a year in the browser and the CDN.
        source: '/_next/static/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default nextConfig;
