import type { Metadata, Viewport } from 'next';
import React from 'react';
import { ToastProvider } from '@/components/ui/Toast';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Mise · Table Menu & Guest Ordering',
    template: '%s · Mise',
  },
  description: 'Scan your table QR code to browse the menu, place orders, and call your server.',
  applicationName: 'Mise Guest Menu',
};

export const viewport: Viewport = {
  themeColor: '#13251F',
  width: 'device-width',
  initialScale: 1,
};

export default function CustomerQrRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Familjen+Grotesk:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..600&family=Spline+Sans+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
