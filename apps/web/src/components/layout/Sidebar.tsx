'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navigationConfig, NavItem } from '@/config/navigation';
import { cn } from '@/components/ui/Button';
import type { BusinessBranding, BusinessFeatures } from '@rms/types';
import { X, Building2 } from 'lucide-react';

export interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  userPermissions?: string[];
  enabledModules?: { restaurant: boolean; hotel: boolean; cafe: boolean };
  enabledFeatures?: BusinessFeatures;
  branding?: BusinessBranding;
  businessName?: string;
}

export function Sidebar({
  isOpen,
  onClose,
  userPermissions,
  enabledModules = { restaurant: true, hotel: false, cafe: false },
  enabledFeatures,
  branding,
  businessName = 'RMS Hospitality',
}: SidebarProps) {
  const pathname = usePathname();
  const accentColor = branding?.primaryColor || '#4f46e5';

  const isItemVisible = (item: NavItem) => {
    if (item.module === 'hotel' && !enabledModules.hotel) return false;
    if (item.module === 'cafe' && !enabledModules.cafe) return false;
    if (item.featureKey && enabledFeatures && enabledFeatures[item.featureKey] === false) {
      return false;
    }
    if (item.requiredPermission && userPermissions) {
      return userPermissions.includes(item.requiredPermission);
    }
    return true;
  };

  return (
    <>
      {/* Mobile/Tablet Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={cn(
          'fixed top-0 bottom-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-slate-100">
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={branding?.logoUrl || '/logo.svg'}
              alt={`${businessName} Logo`}
              className="w-8 h-8 rounded-lg shadow-sm border border-slate-200 object-cover shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-slate-900 leading-tight text-sm truncate">
                {businessName}
              </span>
              <span
                className="text-[11px] font-medium truncate"
                style={{ color: accentColor }}
              >
                {branding?.tagline || 'Dine-in · QSR · Kitchen'}
              </span>
            </div>
          </Link>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Active Business indicator */}
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Building2 className="w-4 h-4 text-brand-600 shrink-0" />
            <span className="font-semibold text-slate-800 truncate">{businessName}</span>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {navigationConfig.map((section) => {
            const visibleItems = section.items.filter(isItemVisible);
            if (visibleItems.length === 0) return null;

            return (
              <div key={section.title} className="space-y-1">
                <div className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                  {section.title}
                </div>
                {visibleItems.map((item) => {
                  const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => onClose()}
                      className={cn(
                        'flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors group',
                        isActive
                          ? 'bg-brand-50 text-brand-700'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon
                          className={cn(
                            'w-4 h-4 transition-colors',
                            isActive ? 'text-brand-600' : 'text-slate-400 group-hover:text-slate-600'
                          )}
                        />
                        <span>{item.title}</span>
                      </div>
                      {item.badge && (
                        <span
                          className={cn(
                            'text-[10px] font-semibold px-1.5 py-0.5 rounded-full',
                            item.badge === 'Live'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-slate-100 text-slate-600'
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Footer info */}
        <div className="p-4 border-t border-slate-100 text-xs text-slate-400 text-center">
          RMS Core v1.0 (Phase 1)
        </div>
      </aside>
    </>
  );
}
