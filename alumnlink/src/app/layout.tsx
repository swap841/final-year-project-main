/**
 * FILE: src/app/layout.tsx
 * PURPOSE: Root HTML layout — Inter + JetBrains Mono fonts, Material Symbols link, ToastProvider, default metadata.
 * TYPE: layout
 * CALLED BY: Next.js App Router (every route)
 * CALLS: next/font/google, hooks/useToast → ToastProvider, app/globals.css
 * EXPORTS: default RootLayout, metadata, viewport
 * CONTROL FLOW: request → RootLayout wraps every page
 * SIZE: small
 */
import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import type { ReactNode } from 'react';
import { ToastProvider } from '@/hooks/useToast';
import { resolveAppUrl } from '@/lib/env';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(resolveAppUrl()),
  title: { default: 'AlumnLink — Verified alumni network for Indian colleges', template: '%s · AlumnLink' },
  description: 'Connect verified students, alumni, faculty and placement officers of your college. Jobs, events, mentorship and giving back.',
  icons: { icon: '/icon.svg', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'AlumnLink', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#000a24', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" className={`${inter.variable} ${mono.variable}`}>
      <head>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap" />
      </head>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
