/**
 * FILE: src/app/manifest.ts
 * PURPOSE: Web app manifest — makes AlumnLink installable (required for iPhone web push, iOS 16.4+).
 * TYPE: config
 * CALLED BY: Next.js metadata route → /manifest.webmanifest
 * CALLS: none
 * EXPORTS: default manifest()
 * CONTROL FLOW: static
 * SIZE: small
 */
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'AlumnLink — Verified alumni network',
    short_name: 'AlumnLink',
    description: 'Connect verified students, alumni, faculty and placement officers of your college.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f8f9ff',
    theme_color: '#000a24',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}
