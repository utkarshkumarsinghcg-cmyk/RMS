import React from 'react';
import { AuthProvider } from '@/context/AuthContext';

export default function KitchenLayout({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
