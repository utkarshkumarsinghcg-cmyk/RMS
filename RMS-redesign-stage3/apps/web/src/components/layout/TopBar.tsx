'use client';

import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Menu, MapPin, ChevronDown, LogOut, Check, Bell } from 'lucide-react';
import { Permissions, SocketEvents } from '@rms/constants';
import { useRealtime } from '@/hooks/useRealtime';
import { useToast } from '@/components/ui/Toast';
import { useDismiss } from '@/components/ui/useDismiss';
import { cn } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { apiFetchPage } from '@/lib/api';

export interface TopBarProps {
  onToggleSidebar: () => void;
}

/** Arrow-key navigation inside an open menu panel. */
function onMenuKeyDown(e: React.KeyboardEvent<HTMLElement>) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"],[role="menuitemradio"]'));
  if (!items.length) return;
  e.preventDefault();
  const i = items.indexOf(document.activeElement as HTMLElement);
  let next = i;
  if (e.key === 'ArrowDown') next = (i + 1) % items.length;
  if (e.key === 'ArrowUp') next = (i - 1 + items.length) % items.length;
  if (e.key === 'Home') next = 0;
  if (e.key === 'End') next = items.length - 1;
  items[next]?.focus();
}

export function TopBar({ onToggleSidebar }: TopBarProps) {
  const [branchOpen, setBranchOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const branchRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const { user, scope, branches, activeBranch, switchBranch, logout, hasPermission } = useAuth();
  const qc = useQueryClient();
  const canSeeRequests = hasPermission(Permissions.TABLE_VIEW);
  const openRequests = useQuery({
    queryKey: ['notifications', 'open-count', activeBranch?.id],
    enabled: canSeeRequests && !!activeBranch,
    refetchInterval: 30_000,
    queryFn: async () => {
      const res = await apiFetchPage('/notifications?status=open&limit=1');
      return (res.meta.openCount as number | undefined) ?? 0;
    },
  });
  useRealtime(canSeeRequests ? ['floor'] : [], [SocketEvents.NOTIFICATION_CREATED, SocketEvents.NOTIFICATION_ACKNOWLEDGED], () =>
    qc.invalidateQueries({ queryKey: ['notifications'] })
  );
  const openCount = openRequests.data ?? 0;

  const closeBranch = useCallback(() => setBranchOpen(false), []);
  const closeUser = useCallback(() => setUserOpen(false), []);
  useDismiss(branchRef, branchOpen, closeBranch);
  useDismiss(userRef, userOpen, closeUser);

  const currentBranchName = activeBranch?.name || 'No active branch';
  const initials = (user?.name || user?.email || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const handleSwitchBranch = async (branch: { id: string; name: string }) => {
    setBranchOpen(false);
    if (branch.id === activeBranch?.id) return;
    setIsSwitching(true);
    try {
      await switchBranch(branch.id);
      toast({ type: 'success', title: 'Branch switched', message: `Now working in ${branch.name}` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Could not switch branch', message: err?.message || 'Unable to switch active branch' });
    } finally {
      setIsSwitching(false);
    }
  };

  const menuPanel =
    'absolute z-50 mt-1.5 animate-rise-in rounded-xl bg-white py-1.5 shadow-pop';
  const itemClass =
    'flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm text-slate-800 hover:bg-brand-50 hover:text-brand-800 focus-visible:bg-brand-50';

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="rounded-lg p-2 text-slate-700 transition-colors hover:bg-slate-100 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Branch switcher */}
        <div className="relative" ref={branchRef}>
          <button
            type="button"
            aria-expanded={branchOpen}
            aria-haspopup="menu"
            disabled={isSwitching || branches.length === 0}
            onClick={() => setBranchOpen((o) => !o)}
            className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
          >
            <MapPin className="h-4 w-4 text-brand-600" aria-hidden="true" />
            <span className="max-w-[9rem] truncate sm:max-w-xs">{isSwitching ? 'Switching…' : currentBranchName}</span>
            <ChevronDown className={cn('h-4 w-4 text-slate-500 transition-transform', branchOpen && 'rotate-180')} aria-hidden="true" />
          </button>
          {branchOpen && (
            <div role="menu" aria-label="Switch branch" onKeyDown={onMenuKeyDown} className={cn(menuPanel, 'left-0 w-64')}>
              <div className="px-3 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">Branch</div>
              {branches.map((branch) => {
                const selected = branch.id === activeBranch?.id;
                return (
                  <button
                    key={branch.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={() => handleSwitchBranch(branch)}
                    className={itemClass}
                  >
                    <span className="truncate">{branch.name}</span>
                    {selected && <Check className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1">
      {canSeeRequests && (
        <Link
          href="/notifications"
          aria-label={openCount > 0 ? `Guest requests, ${openCount} open` : 'Guest requests'}
          className="relative rounded-lg p-2 text-slate-700 transition-colors hover:bg-slate-100"
        >
          <Bell className="h-5 w-5" />
          {openCount > 0 && (
            <span className="num absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-700 px-1 text-[10px] font-semibold text-white">
              {openCount > 9 ? '9+' : openCount}
            </span>
          )}
        </Link>
      )}
      {/* Account */}
      <div className="relative" ref={userRef}>
        <button
          type="button"
          aria-expanded={userOpen}
          aria-haspopup="menu"
          aria-label="Account menu"
          onClick={() => setUserOpen((o) => !o)}
          className="flex items-center gap-2.5 rounded-lg p-1 pr-2 transition-colors hover:bg-slate-100"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-800 text-xs font-semibold text-white">
            {initials || 'U'}
          </span>
          <span className="hidden flex-col text-left sm:flex">
            <span className="text-sm font-medium leading-tight text-slate-900">{user?.name || 'Staff'}</span>
            <span className="text-xs capitalize leading-tight text-slate-600">{(scope?.role || 'staff').replace(/_/g, ' ')}</span>
          </span>
          <ChevronDown className="hidden h-4 w-4 text-slate-500 sm:block" aria-hidden="true" />
        </button>
        {userOpen && (
          <div role="menu" aria-label="Account" onKeyDown={onMenuKeyDown} className={cn(menuPanel, 'right-0 w-60')}>
            <div className="border-b border-slate-100 px-3 pb-2 pt-1">
              <p className="truncate text-sm font-medium text-slate-900">{user?.name || 'Staff'}</p>
              {user?.email && <p className="truncate text-xs text-slate-600">{user.email}</p>}
            </div>
            <Link href="/account" role="menuitem" onClick={() => setUserOpen(false)} className={itemClass}>
              <span>Account & permissions</span>
            </Link>
            <button type="button" role="menuitem" onClick={logout} className={cn(itemClass, 'text-red-700 hover:bg-red-50 hover:text-red-800')}>
              <span>Sign out</span>
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      </div>
    </header>
  );
}
