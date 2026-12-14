import React from 'react';
import type { Metadata } from 'next';
import { GuestMenuView } from '@/components/customer/GuestMenuView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Table menu',
  description: 'Browse the menu, order from your table, and call your server.',
};

export default async function TableMenuPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ branchId?: string | string[] }>;
}) {
  const { code } = await params;
  const query = await searchParams;
  const branchId = typeof query.branchId === 'string' ? query.branchId : undefined;

  return <GuestMenuView code={code} branchId={branchId} />;
}
