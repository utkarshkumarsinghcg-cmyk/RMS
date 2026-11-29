import { Permissions, Permission } from '@rms/constants';
import {
  LayoutDashboard,
  UtensilsCrossed,
  ChefHat,
  SquareSlash,
  Receipt,
  BarChart3,
  Users,
  Settings,
  Coffee,
  Layers,
  Zap,
  QrCode,
} from 'lucide-react';
import React from 'react';

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  module: 'restaurant' | 'hotel' | 'cafe' | 'common' | 'admin';
  requiredPermission?: Permission;
  badge?: string;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const navigationConfig: NavSection[] = [
  {
    title: 'POS & Floor Operations',
    items: [
      {
        title: 'Overview',
        href: '/dashboard',
        icon: LayoutDashboard,
        module: 'common',
      },
      {
        title: 'QSR Counter POS',
        href: '/qsr',
        icon: Zap,
        module: 'restaurant',
        requiredPermission: Permissions.ORDERS_CREATE,
        badge: 'Fast',
      },
      {
        title: 'Orders / Takeaway',
        href: '/orders',
        icon: UtensilsCrossed,
        module: 'restaurant',
        requiredPermission: Permissions.ORDERS_VIEW,
      },
      {
        title: 'Table Floor (Dine-in)',
        href: '/tables',
        icon: SquareSlash,
        module: 'restaurant',
        requiredPermission: Permissions.TABLE_VIEW,
      },
      {
        title: 'Kitchen Display (KDS)',
        href: '/kitchen',
        icon: ChefHat,
        module: 'restaurant',
        requiredPermission: Permissions.KITCHEN_VIEW,
        badge: 'Live',
      },
      {
        title: 'Menu Catalog',
        href: '/menu',
        icon: Layers,
        module: 'restaurant',
        requiredPermission: Permissions.MENU_VIEW,
      },
      {
        title: 'Customer Table QR',
        href: '/customer',
        icon: QrCode,
        module: 'restaurant',
        badge: 'Guest PWA',
      },
    ],
  },
  {
    title: 'Finance & Sales',
    items: [
      {
        title: 'Invoices & Settlements',
        href: '/invoices',
        icon: Receipt,
        module: 'restaurant',
        requiredPermission: Permissions.INVOICE_CREATE,
      },
      {
        title: 'Sales Reports & Analytics',
        href: '/reports',
        icon: BarChart3,
        module: 'restaurant',
        requiredPermission: Permissions.REPORTS_SALES_VIEW,
      },
    ],
  },
  {
    title: 'Administration',
    items: [
      {
        title: 'Staff & Roles',
        href: '/staff',
        icon: Users,
        module: 'admin',
        requiredPermission: Permissions.STAFF_INVITE,
      },
      {
        title: 'Settings',
        href: '/settings',
        icon: Settings,
        module: 'common',
        requiredPermission: Permissions.BUSINESS_UPDATE,
      },
    ],
  },
];
