'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navigationConfig, NavItem } from '@/config/navigation';
import { cn } from '@/components/ui/Button';
import { Logo } from '@/components/brand/Logo';
import type { BusinessBranding, BusinessFeatures } from '@rms/types';
import { X } from 'lucide-react';

export interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  userPermissions?: string[];
  enabledModules?: { restaurant: boolean; hotel: boolean; cafe: boolean };
  enabledFeatures?: BusinessFeatures;
  branding?: BusinessBranding;
  businessName?: string;
}

/** Tenant mark: the business's own logo when set, otherwise an initial on its brand colour. */
function TenantMark({ name, branding }: { name: string; branding?: BusinessBranding }) {
  if (branding?.logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={branding.logoUrl}
        alt=""
        className="h-9 w-9 shrink-0 rounded-lg bg-white object-cover ring-1 ring-white/20"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sm font-semibold text-white ring-1 ring-white/20"
      style={branding?.primaryColor ? { backgroundColor: branding.primaryColor } : undefined}
    >
      {(name.trim()[0] || 'R').toUpperCase()}
    </span>
  );
}

export function Sidebar({
  isOpen,
  onClose,
  userPermissions,
  enabledModules = { restaurant: true, hotel: false, cafe: false },
  enabledFeatures,
  branding,
  businessName = 'Your workspace',
}: SidebarProps) {
  const pathname = usePathname();

  // Escape closes the mobile drawer.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const isItemVisible = (item: NavItem) => {
    if (item.module === 'hotel' && !enabledModules.hotel) return false;
    if (item.module === 'cafe' && !enabledModules.cafe) return false;
    if (item.featureKey && enabledFeatures && enabledFeatures[item.featureKey] === false) return false;
    if (item.requiredPermission && userPermissions) return userPermissions.includes(item.requiredPermission);
    return true;
  };

  return (
    <>
      {isOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 animate-fade-in bg-slate-900/50 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        aria-label="Primary"
        className={cn(
          'no-print fixed bottom-0 left-0 top-0 z-40 flex w-64 flex-col bg-brand-900 text-brand-100 transition-transform duration-200 ease-out lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Tenant header */}
        <div className="flex h-16 items-center justify-between gap-2 border-b border-white/10 px-4">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-3 rounded-lg">
            <TenantMark name={businessName} branding={branding} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold leading-tight text-white">{businessName}</span>
              {branding?.tagline && (
                <span className="truncate text-xs leading-tight text-brand-200">{branding.tagline}</span>
              )}
            </span>
          </Link>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={onClose}
            className="rounded-lg p-1.5 text-brand-200 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Main" className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {navigationConfig.map((section) => {
            const visibleItems = section.items.filter(isItemVisible);
            if (visibleItems.length === 0) return null;
            return (
              <div key={section.title}>
                <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-brand-300">
                  {section.title}
                </div>
                <ul className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={onClose}
                          aria-current={isActive ? 'page' : undefined}
                          className={cn(
                            'group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                            isActive ? 'bg-white/10 text-white' : 'text-brand-100 hover:bg-white/5 hover:text-white'
                          )}
                        >
                          {isActive && (
                            <span aria-hidden="true" className="absolute -left-3 h-5 w-1 rounded-r-full bg-white" />
                          )}
                          <Icon
                            className={cn(
                              'h-4 w-4 shrink-0 transition-colors',
                              isActive ? 'text-white' : 'text-brand-300 group-hover:text-white'
                            )}
                          />
                          <span className="truncate">{item.title}</span>
                          {item.badge && (
                            <span className="ml-auto rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-brand-100">
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Product mark: RMS is the suite; the tenant above is the workspace. */}
        <div className="border-t border-white/10 px-5 py-4">
          <Logo variant="lockup" className="h-6 w-auto text-brand-300" title="RMS" />
        </div>
      </aside>
    </>
  );
}
