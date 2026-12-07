'use client';

import React, { use } from 'react';
import { CustomerDiningView } from '@/components/customer/CustomerDiningView';

export default function TableQrRedirectPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  return <CustomerDiningView initialTableCode={code} />;
}
