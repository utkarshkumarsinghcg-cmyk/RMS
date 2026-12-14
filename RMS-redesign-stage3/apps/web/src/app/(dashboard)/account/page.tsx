'use client';

import React from 'react';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

const group = (p: string) => p.split('.')[0].replace(/_/g, ' ');

export default function AccountPage() {
  const { user, scope, business, branches, activeBranch, logout } = useAuth();
  const grouped = (scope?.permissions || []).reduce<Record<string, string[]>>((acc, p) => {
    (acc[group(p)] ||= []).push(p);
    return acc;
  }, {});

  return (
    <div>
      <PageHeader title="Account" description="Who you're signed in as and what you can do here." actions={<Button variant="outline" onClick={logout}><LogOut className="h-4 w-4" aria-hidden="true" /> Sign out</Button>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" />
          <dl className="space-y-3 text-sm">
            <div><dt className="text-xs text-slate-600">Name</dt><dd className="font-medium text-slate-900">{user?.name || '—'}</dd></div>
            <div><dt className="text-xs text-slate-600">Email</dt><dd className="text-slate-900">{user?.email || '—'}</dd></div>
            <div><dt className="text-xs text-slate-600">Role</dt><dd className="capitalize text-slate-900">{(scope?.role || '').toString().replace(/_/g, ' ') || '—'}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-slate-600">To change your password, use “Forgot password” on the sign-in page.</p>
        </Card>
        <Card>
          <CardHeader title="Workspace" />
          <dl className="space-y-3 text-sm">
            <div><dt className="text-xs text-slate-600">Business</dt><dd className="font-medium text-slate-900">{business?.name || '—'}</dd></div>
            <div><dt className="text-xs text-slate-600">Active branch</dt><dd className="text-slate-900">{activeBranch?.name || '—'}</dd></div>
            <div><dt className="text-xs text-slate-600">Your branches</dt><dd className="mt-1 flex flex-wrap gap-1">{branches.map((b) => <Badge key={b.id} tone={b.id === activeBranch?.id ? 'brand' : 'neutral'}>{b.name}</Badge>)}</dd></div>
          </dl>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Permissions" description="Set by your role. Ask an owner if you need something changed." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(grouped).map(([g, perms]) => (
              <div key={g}>
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">{g}</div>
                <ul className="space-y-0.5 text-sm text-slate-800">{perms.map((p) => <li key={p} className="font-mono text-xs">{p}</li>)}</ul>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
