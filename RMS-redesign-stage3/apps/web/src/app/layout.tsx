import type { Metadata, Viewport } from 'next';
import React from 'react';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'RMS – Restaurant, hotel and café operations',
    template: '%s · RMS',
  },
  description:
    'RMS runs dine-in, counter, kitchen, billing and hotel stays from one multi-branch workspace.',
  applicationName: 'RMS',
};

export const viewport: Viewport = {
  themeColor: '#3B1D4E',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning className="min-h-screen bg-surface-light font-sans text-slate-900">
        {children}
      </body>
    </html>
  );
}
