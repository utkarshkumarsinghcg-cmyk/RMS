import React from 'react';
import type { Metadata } from 'next';
import { GuestLanding } from '@/components/customer/GuestLanding';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Welcome to your table',
  description: 'Scan, settle in, and open the Mise table menu.',
};

export default async function TableLandingPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ branchId?: string | string[] }>;
}) {
  const { code } = await params;
  const query = await searchParams;
  const branchId = typeof query.branchId === 'string' ? query.branchId : undefined;

  return <GuestLanding code={code} branchId={branchId} />;
}
