import type { Metadata } from 'next';
import React from 'react';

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
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, -apple-system, sans-serif', backgroundColor: '#F8FAFC' }}>
        {children}
      </body>
    </html>
  );
}
