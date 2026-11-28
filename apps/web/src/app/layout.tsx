import type { Metadata } from 'next';
import React from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'RMS - Restaurant · Hotel · Café Management System',
  description: 'Multi-tenant Operations Hub',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="bg-surface-light text-slate-900 min-h-screen"
      >
        {children}
      </body>
    </html>
  );
}
