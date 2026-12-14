'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  ChevronDown,
  ChevronsUpDown,
  CircleUserRound,
  LogOut,
  Menu,
  MonitorPlay,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { visibleNavigation } from '@/config/navigation';
import { Logo, LogoMark } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { useNow, useOutsideClick } from '@/lib/hooks';
import { formatDate, formatTime, initials, roleLabel } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, business, scope, branches, activeBranch, isLoading, error, logout, hasPermission, feature } = useAuth();
  const { refreshSession } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isLoading && !user) router.replace('/login');
  }, [isLoading, user, router]);

  const sections = useMemo(
    () => visibleNavigation(business, hasPermission),
    [business, hasPermission]
  );

  if (isLoading) {
    return <OpeningScreen />;
  }

  if (!user) {
    return error ? (
      <div className="flex min-h-screen items-center justify-center bg-paper px-6">
        <div className="w-full max-w-sm rounded-xl border border-line bg-card p-6 text-center">
          <LogoMark size={34} className="mx-auto" />
          <h1 className="mt-4 font-display text-[24px] text-ink">The house is not answering</h1>
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{error}</p>
          <Button className="mt-4 w-full" onClick={() => refreshSession()}>
            Try again
          </Button>
        </div>
      </div>
    ) : (
      <OpeningScreen />
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      <div className="no-print fixed inset-y-0 left-0 z-40 hidden w-[var(--rail)] lg:block">
        <Rail sections={sections} pathname={pathname} business={business} user={user} scope={scope} />
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Close navigation"
            className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative h-full w-[270px] max-w-[82vw] animate-rise">
            <Rail
              sections={sections}
              pathname={pathname}
              business={business}
              user={user}
              scope={scope}
              onClose={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="lg:pl-[var(--rail)]">
        <TopBar
          onMenu={() => setMobileOpen(true)}
          activeBranch={activeBranch}
          branches={branches}
          user={user}
          scope={scope}
          business={business}
          busy={isLoading}
          onLogout={logout}
          pathname={pathname}
        />
        <main className="mx-auto w-full max-w-[1560px] px-4 pb-24 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pb-14">
          {children}
        </main>
        <MobileBar sections={sections} pathname={pathname} onMore={() => setMobileOpen(true)} />
      </div>
    </div>
  );
}

function OpeningScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper">
      <div className="relative">
        <LogoMark size={46} />
        <span className="absolute -right-1 -top-1 flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-saffron opacity-60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-saffron" />
        </span>
      </div>
      <div className="mt-4 font-display text-[22px] tracking-[-0.03em] text-ink">Opening the house</div>
      <div className="mt-1 text-[12px] text-muted">Setting the floor, the pass, and the ledger</div>
    </div>
  );
}

function Rail({
  sections,
  pathname,
  business,
  user,
  scope,
  onClose,
}: {
  sections: ReturnType<typeof visibleNavigation>;
  pathname: string;
  business: ReturnType<typeof useAuth>['business'];
  user: ReturnType<typeof useAuth>['user'];
  scope: ReturnType<typeof useAuth>['scope'];
  onClose?: () => void;
}) {
  const isRestaurant = business?.modules?.restaurant || business?.modules?.cafe;
  return (
    <div className="rail-texture flex h-full flex-col text-paper">
      <div className="flex h-16 items-center gap-2 px-5">
        <Link href="/dashboard" className="inline-flex" onClick={onClose}>
          <Logo size={28} tone="paper" />
        </Link>
        {onClose && (
          <button
            onClick={onClose}
            className="ml-auto rounded-lg p-1.5 text-paper/60 hover:bg-paper/10 hover:text-paper lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mx-4 mb-3 rounded-lg border border-paper/10 bg-cellar/50 px-3 py-2.5">
        <div className="flex items-center gap-2 text-[12px] font-medium text-paper">
          <Building2 className="h-3.5 w-3.5 text-saffron/80" />
          <span className="truncate">{business?.name || 'Your business'}</span>
        </div>
        <div className="mt-0.5 pl-5 text-[10.5px] text-paper/45">
          {business?.usageType ? business.usageType.replace(/_/g, ' ') : 'operations'}
        </div>
      </div>

      <nav className="scroll-thin flex-1 overflow-y-auto px-3 pb-4">
        {sections.map((section) => (
          <div key={section.title} className="mb-4">
            <div className="px-2 pb-1.5 text-[9.5px] font-medium tracking-[0.14em] text-paper/35">
              {section.title.toUpperCase()}
            </div>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active =
                  pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={cn(
                      'group flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[12.5px] transition-colors',
                      active
                        ? 'bg-paper/10 text-paper'
                        : 'text-paper/60 hover:bg-paper/5 hover:text-paper/90'
                    )}
                  >
                    <Icon
                      className={cn('h-[15px] w-[15px] shrink-0', active ? 'text-saffron' : 'text-paper/40 group-hover:text-paper/70')}
                      strokeWidth={1.8}
                    />
                    <span className="truncate">{item.title}</span>
                    {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-saffron" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-paper/10 p-3">
        {isRestaurant && (
          <Link
            href="/kitchen"
            onClick={onClose}
            className="flex items-center gap-2.5 rounded-lg border border-paper/10 bg-cellar/50 px-3 py-2.5 transition-colors hover:border-paper/20 hover:bg-cellar"
          >
            <MonitorPlay className="h-4 w-4 text-saffron" strokeWidth={1.7} />
            <span className="min-w-0">
              <span className="block text-[11.5px] font-medium text-paper/90">Kitchen screen</span>
              <span className="block text-[10px] text-paper/40">Full-screen pass</span>
            </span>
            <span className="ml-auto h-1.5 w-1.5 animate-pulse-dot rounded-full bg-saffron" />
          </Link>
        )}
        <div className="mt-3 flex items-center gap-2.5 px-1">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-paper/20 bg-paper/10 text-[10.5px] font-medium text-paper">
            {initials(user?.name)}
          </span>
          <div className="min-w-0">
            <div className="truncate text-[11.5px] font-medium text-paper/90">{user?.name}</div>
            <div className="truncate text-[10px] text-paper/40">{roleLabel[scope?.role || ''] || scope?.role}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TopBar({
  onMenu,
  activeBranch,
  branches,
  user,
  scope,
  business,
  onLogout,
  pathname,
}: {
  onMenu: () => void;
  activeBranch: ReturnType<typeof useAuth>['activeBranch'];
  branches: ReturnType<typeof useAuth>['branches'];
  user: ReturnType<typeof useAuth>['user'];
  scope: ReturnType<typeof useAuth>['scope'];
  business: ReturnType<typeof useAuth>['business'];
  busy: boolean;
  onLogout: () => Promise<void>;
  pathname: string;
}) {
  const { switchBranch, hasPermission } = useAuth();
  const { success, error } = useToast();
  const now = useNow(15000);
  const [branchOpen, setBranchOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const branchRef = useOutsideClick<HTMLDivElement>(() => setBranchOpen(false), branchOpen);
  const userRef = useOutsideClick<HTMLDivElement>(() => setUserOpen(false), userOpen);

  const sections = visibleNavigation(business, hasPermission);
  const navMatch = sections.flatMap((s) => s.items).find((i) => pathname === i.href || pathname.startsWith(i.href + '/'));
  const pageLabel = navMatch?.title || 'Overview';

  const doSwitch = async (id: string) => {
    setBranchOpen(false);
    if (id === activeBranch?.id) return;
    setSwitching(true);
    try {
      await switchBranch(id);
      success('Branch switched', 'The floor and ledger now follow this branch.');
    } catch (err) {
      error('Could not switch branch', err instanceof Error ? err.message : undefined);
    } finally {
      setSwitching(false);
    }
  };

  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-[1560px] items-center gap-2 px-4 sm:h-16 sm:gap-3 sm:px-6 lg:px-8">
        <button
          onClick={onMenu}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-card text-ink-soft hover:text-ink lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="hidden items-center gap-1.5 text-[12px] text-muted sm:flex">
          <span className="hidden md:inline">{business?.name}</span>
          <span className="hidden text-line-strong md:inline">/</span>
          <span className="font-medium text-ink">{pageLabel}</span>
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <div className="hidden items-center gap-2 rounded-lg border border-line bg-card px-2.5 py-1.5 font-mono text-[11px] text-ink-soft md:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-sage" />
            {formatTime(new Date(now))}
            <span className="text-muted/70">·</span>
            <span className="text-muted">{formatDate(new Date(now))}</span>
          </div>

          <div className="relative" ref={branchRef}>
            <button
              onClick={() => setBranchOpen((v) => !v)}
              disabled={switching}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 text-[12px] text-ink-soft transition-colors hover:border-line-strong disabled:opacity-60"
            >
              <Building2 className="h-3.5 w-3.5 text-muted" />
              <span className="max-w-[110px] truncate font-medium text-ink">
                {activeBranch?.name || 'Select branch'}
              </span>
              <ChevronDown className="h-3 w-3 text-muted" />
            </button>
            {branchOpen && (
              <div className="absolute right-0 top-11 z-50 w-64 overflow-hidden rounded-xl border border-line bg-card shadow-lift">
                <div className="border-b border-line px-3 py-2 text-[10.5px] text-muted">
                  Branches you can open
                </div>
                <div className="max-h-64 overflow-y-auto p-1">
                  {branches.map((branch) => (
                    <button
                      key={branch.id}
                      onClick={() => doSwitch(branch.id)}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors hover:bg-bone',
                        branch.id === activeBranch?.id ? 'text-ink' : 'text-ink-soft'
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{branch.name}</span>
                        <span className="block font-mono text-[10px] text-muted">{branch.code}</span>
                      </span>
                      {branch.id === activeBranch?.id && (
                        <span className="ml-auto h-1.5 w-1.5 rounded-full bg-saffron" />
                      )}
                    </button>
                  ))}
                </div>
                {hasPermission('branch.create') && (
                  <Link
                    href="/settings?tab=branches"
                    onClick={() => setBranchOpen(false)}
                    className="flex items-center gap-2 border-t border-line px-3 py-2 text-[11.5px] text-muted hover:bg-bone hover:text-ink"
                  >
                    <Settings className="h-3.5 w-3.5" /> Manage branches
                  </Link>
                )}
              </div>
            )}
          </div>

          <div className="relative" ref={userRef}>
            <button
              onClick={() => setUserOpen((v) => !v)}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-card px-1.5 pr-2 text-[12px] transition-colors hover:border-line-strong"
              aria-label="Account menu"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-bottle text-[9.5px] font-medium text-paper">
                {initials(user?.name)}
              </span>
              <span className="hidden max-w-[100px] truncate font-medium text-ink sm:block">
                {user?.name?.split(' ')[0]}
              </span>
              <ChevronsUpDown className="hidden h-3 w-3 text-muted sm:block" />
            </button>
            {userOpen && (
              <div className="absolute right-0 top-11 z-50 w-60 overflow-hidden rounded-xl border border-line bg-card shadow-lift">
                <div className="border-b border-line px-3.5 py-3">
                  <div className="truncate text-[12.5px] font-medium text-ink">{user?.name}</div>
                  <div className="truncate text-[11px] text-muted">{user?.email}</div>
                  <div className="mt-1.5 inline-flex rounded-full border border-line bg-bone px-2 py-0.5 text-[10px] text-ink-soft">
                    {roleLabel[scope?.role || ''] || scope?.role}
                  </div>
                </div>
                <div className="p-1">
                  {hasPermission('business.update') && (
                    <Link
                      href="/settings"
                      onClick={() => setUserOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-ink-soft hover:bg-bone hover:text-ink"
                    >
                      <Settings className="h-3.5 w-3.5" /> Settings
                    </Link>
                  )}
                  <Link
                    href="/staff"
                    onClick={() => setUserOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-ink-soft hover:bg-bone hover:text-ink"
                  >
                    <CircleUserRound className="h-3.5 w-3.5" /> Staff & attendance
                  </Link>
                  <button
                    onClick={() => {
                      setUserOpen(false);
                      void onLogout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] text-oxblood hover:bg-red-bg/60"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function MobileBar({
  sections,
  pathname,
  onMore,
}: {
  sections: ReturnType<typeof visibleNavigation>;
  pathname: string;
  onMore: () => void;
}) {
  const items = [
    ...sections.flatMap((s) => s.items).filter((i) => ['/dashboard', '/tables', '/orders', '/kitchen'].includes(i.href)),
  ].slice(0, 4);
  const visible = items.length ? items : sections.flatMap((s) => s.items).slice(0, 4);

  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-lg">
        {visible.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px]',
                active ? 'text-ink' : 'text-muted'
              )}
            >
              <Icon className={cn('h-[18px] w-[18px]', active && 'text-saffron')} strokeWidth={1.8} />
              {item.title.replace('Counter ', '').replace(' display', '')}
            </Link>
          );
        })}
        <button onClick={onMore} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] text-muted">
          <Menu className="h-[18px] w-[18px]" strokeWidth={1.8} />
          More
        </button>
      </div>
    </nav>
  );
}

export function QuickSearchHint() {
  return (
    <div className="hidden items-center gap-2 rounded-lg border border-line bg-card px-2.5 py-1.5 text-[11px] text-muted xl:flex">
      <Search className="h-3 w-3" /> Search
      <kbd className="rounded border border-line bg-bone px-1 font-mono text-[9px] text-ink-soft">/</kbd>
    </div>
  );
}
