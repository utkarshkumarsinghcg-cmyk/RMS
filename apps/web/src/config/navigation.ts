import {
  LayoutDashboard,
  SquareSlash,
  UtensilsCrossed,
  Zap,
  ChefHat,
  Layers,
  QrCode,
  Receipt,
  BarChart3,
  BedDouble,
  CalendarCheck,
  UserCheck,
  DoorOpen,
  Users,
  Settings,
} from 'lucide-react';
import { Permissions, type Permission } from '@rms/constants';
import type { Business } from '@/lib/types';
import type React from 'react';

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  module: 'restaurant' | 'hotel' | 'common';
  featureKey?: keyof NonNullable<Business['features']>;
  permission?: Permission;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const navigation: NavSection[] = [
  {
    title: 'Service',
    items: [
      { title: 'Overview', href: '/dashboard', icon: LayoutDashboard, module: 'common' },
      {
        title: 'Floor plan',
        href: '/tables',
        icon: SquareSlash,
        module: 'restaurant',
        featureKey: 'dineIn',
        permission: Permissions.TABLE_VIEW,
      },
      {
        title: 'Orders',
        href: '/orders',
        icon: UtensilsCrossed,
        module: 'restaurant',
        permission: Permissions.ORDERS_VIEW,
      },
      {
        title: 'Counter POS',
        href: '/qsr',
        icon: Zap,
        module: 'restaurant',
        featureKey: 'qsr',
        permission: Permissions.ORDERS_CREATE,
      },
    ],
  },
  {
    title: 'Kitchen',
    items: [
      {
        title: 'Kitchen display',
        href: '/kitchen',
        icon: ChefHat,
        module: 'restaurant',
        featureKey: 'kitchenDisplay',
        permission: Permissions.KITCHEN_VIEW,
      },
      {
        title: 'Menu',
        href: '/menu',
        icon: Layers,
        module: 'restaurant',
        permission: Permissions.MENU_VIEW,
      },
      {
        title: 'QR menu',
        href: '/qr',
        icon: QrCode,
        module: 'restaurant',
        featureKey: 'qrOrdering',
      },
    ],
  },
  {
    title: 'Front desk',
    items: [
      {
        title: 'Reservations',
        href: '/reservations',
        icon: CalendarCheck,
        module: 'hotel',
        permission: Permissions.RESERVATIONS_VIEW,
      },
      {
        title: 'Rooms',
        href: '/rooms',
        icon: BedDouble,
        module: 'hotel',
        permission: Permissions.ROOMS_VIEW,
      },
      {
        title: 'Room types',
        href: '/room-types',
        icon: DoorOpen,
        module: 'hotel',
        permission: Permissions.ROOMS_VIEW,
      },
      {
        title: 'Guests',
        href: '/guests',
        icon: UserCheck,
        module: 'hotel',
        permission: Permissions.GUESTS_MANAGE,
      },
    ],
  },
  {
    title: 'Money',
    items: [
      {
        title: 'Invoices',
        href: '/invoices',
        icon: Receipt,
        module: 'restaurant',
        permission: Permissions.INVOICE_VIEW,
      },
      {
        title: 'Reports',
        href: '/reports',
        icon: BarChart3,
        module: 'restaurant',
        featureKey: 'reports',
        permission: Permissions.REPORTS_SALES_VIEW,
      },
    ],
  },
  {
    title: 'House',
    items: [
      { title: 'Staff', href: '/staff', icon: Users, module: 'common', permission: Permissions.STAFF_VIEW },
      {
        title: 'Settings',
        href: '/settings',
        icon: Settings,
        module: 'common',
        permission: Permissions.BUSINESS_UPDATE,
      },
    ],
  },
];

export function visibleNavigation(
  business: Business | null,
  can: (permission?: string) => boolean
): NavSection[] {
  return navigation
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (item.module === 'hotel' && !business?.modules?.hotel) return false;
        if (item.module === 'restaurant' && business && !business.modules?.restaurant && !business.modules?.cafe) {
          return false;
        }
        if (item.featureKey && business?.features && business.features[item.featureKey] === false) return false;
        if (item.permission && !can(item.permission)) return false;
        return true;
      }),
    }))
    .filter((section) => section.items.length > 0);
}
