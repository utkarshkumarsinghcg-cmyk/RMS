import type { Metadata, Viewport } from 'next';
import React from 'react';
import { ToastProvider } from '@/components/ui/Toast';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Mise — Every table, ticket, and room in place',
    template: '%s · Mise',
  },
  description:
    'Mise is the operating system for restaurants, cafés, and hotels. Floor, kitchen, front desk, billing, and reports in one calm place.',
  applicationName: 'Mise',
  keywords: ['restaurant management', 'hotel PMS', 'kitchen display', 'POS', 'QR menu', 'Mise'],
  openGraph: {
    title: 'Mise — Every table, ticket, and room in place',
    description: 'One calm operating system for restaurants, cafés, and hotels.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#13251F',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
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
