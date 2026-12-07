import { Permissions, Permission } from '@rms/constants';
import type { BusinessFeatures } from '@rms/types';
import {
  LayoutDashboard,
  UtensilsCrossed,
  ChefHat,
  SquareSlash,
  Receipt,
  BarChart3,
  Users,
  Settings,
  Layers,
  Zap,
  QrCode,
  BedDouble,
  CalendarCheck,
  UserCheck,
} from 'lucide-react';
import React from 'react';

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  module: 'restaurant' | 'hotel' | 'cafe' | 'common' | 'admin';
  featureKey?: keyof BusinessFeatures;
  requiredPermission?: Permission;
  badge?: string;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const navigationConfig: NavSection[] = [
  {
    title: 'Operations Portal',
    items: [
      {
        title: 'Executive Overview',
        href: '/dashboard',
        icon: LayoutDashboard,
        module: 'common',
      },
      {
        title: 'Table Floor & Grid',
        href: '/tables',
        icon: SquareSlash,
        module: 'restaurant',
        featureKey: 'dineIn',
        requiredPermission: Permissions.TABLE_VIEW,
      },
      {
        title: 'QSR Counter POS',
        href: '/qsr',
        icon: Zap,
        module: 'restaurant',
        featureKey: 'qsr',
        requiredPermission: Permissions.ORDERS_CREATE,
        badge: 'Fast',
      },
      {
        title: 'Live Kitchen Display (KDS)',
        href: '/kitchen',
        icon: ChefHat,
        module: 'restaurant',
        featureKey: 'kitchenDisplay',
      },
      {
        title: 'Orders & Takeaways',
        href: '/orders',
        icon: UtensilsCrossed,
        module: 'restaurant',
        requiredPermission: Permissions.ORDERS_VIEW,
      },
      {
        title: 'Menu Catalog',
        href: '/menu',
        icon: Layers,
        module: 'restaurant',
        requiredPermission: Permissions.MENU_VIEW,
      },
      {
        title: 'QR Ordering & Launch Hub',
        href: '/qr',
        icon: QrCode,
        module: 'restaurant',
        featureKey: 'qrOrdering',
      },
    ],
  },
  {
    title: 'Hotel & Stays (PMS)',
    items: [
      {
        title: 'Rooms & Housekeeping',
        href: '/rooms',
        icon: BedDouble,
        module: 'hotel',
        requiredPermission: Permissions.ROOMS_VIEW,
      },
      {
        title: 'Reservations',
        href: '/reservations',
        icon: CalendarCheck,
        module: 'hotel',
        requiredPermission: Permissions.RESERVATIONS_VIEW,
      },
      {
        title: 'Guests',
        href: '/guests',
        icon: UserCheck,
        module: 'hotel',
        requiredPermission: Permissions.GUESTS_MANAGE,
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
        featureKey: 'reports',
        requiredPermission: Permissions.REPORTS_SALES_VIEW,
      },
    ],
  },
  {
    title: 'Administration',
    items: [
      {
        title: 'Staff & Shift Management',
        href: '/staff',
        icon: Users,
        module: 'admin',
        requiredPermission: Permissions.STAFF_VIEW,
      },
      {
        title: 'Customize & Settings',
        href: '/settings',
        icon: Settings,
        module: 'common',
        requiredPermission: Permissions.BUSINESS_UPDATE,
      },
    ],
  },
];
