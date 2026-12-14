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
  Tags,
  SprayCan,
  ScrollText,
  BellRing,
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
    title: 'Operations',
    items: [
      {
        title: 'Overview',
        href: '/dashboard',
        icon: LayoutDashboard,
        module: 'common',
      },
      {
        title: 'Tables',
        href: '/tables',
        icon: SquareSlash,
        module: 'restaurant',
        featureKey: 'dineIn',
        requiredPermission: Permissions.TABLE_VIEW,
      },
      {
        title: 'Counter POS',
        href: '/qsr',
        icon: Zap,
        module: 'restaurant',
        featureKey: 'qsr',
        requiredPermission: Permissions.ORDERS_CREATE,
      },
      {
        title: 'Kitchen',
        href: '/kitchen',
        icon: ChefHat,
        module: 'restaurant',
        featureKey: 'kitchenDisplay',
        requiredPermission: Permissions.KITCHEN_VIEW,
      },
      {
        title: 'Orders',
        href: '/orders',
        icon: UtensilsCrossed,
        module: 'restaurant',
        requiredPermission: Permissions.ORDERS_VIEW,
      },
      {
        title: 'Guest requests',
        href: '/notifications',
        icon: BellRing,
        module: 'restaurant',
        requiredPermission: Permissions.TABLE_VIEW,
      },
      {
        title: 'Menu',
        href: '/menu',
        icon: Layers,
        module: 'restaurant',
        requiredPermission: Permissions.MENU_VIEW,
      },
      {
        title: 'QR codes',
        href: '/qr',
        icon: QrCode,
        module: 'restaurant',
        featureKey: 'qrOrdering',
      },
    ],
  },
  {
    title: 'Hotel',
    items: [
      {
        title: 'Rooms',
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
      {
        title: 'Housekeeping',
        href: '/housekeeping',
        icon: SprayCan,
        module: 'hotel',
        requiredPermission: Permissions.HOUSEKEEPING_MANAGE,
      },
      {
        title: 'Room types',
        href: '/room-types',
        icon: Tags,
        module: 'hotel',
        requiredPermission: Permissions.ROOMS_MANAGE,
      },
    ],
  },
  {
    title: 'Finance',
    items: [
      {
        title: 'Invoices',
        href: '/invoices',
        icon: Receipt,
        module: 'restaurant',
        requiredPermission: Permissions.INVOICE_VIEW,
      },
      {
        title: 'Reports',
        href: '/reports',
        icon: BarChart3,
        module: 'restaurant',
        featureKey: 'reports',
        requiredPermission: Permissions.REPORTS_SALES_VIEW,
      },
    ],
  },
  {
    title: 'Admin',
    items: [
      {
        title: 'Staff',
        href: '/staff',
        icon: Users,
        module: 'admin',
        requiredPermission: Permissions.STAFF_VIEW,
      },
      {
        title: 'Audit log',
        href: '/audit',
        icon: ScrollText,
        module: 'admin',
        requiredPermission: Permissions.AUDIT_VIEW,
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
