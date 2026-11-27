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
  Bed,
  Layers,
  CalendarCheck,
  Contact,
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
    title: 'Operations',
    items: [
      {
        title: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        module: 'common',
      },
      {
        title: 'Orders / POS',
        href: '/orders',
        icon: UtensilsCrossed,
        module: 'restaurant',
        requiredPermission: Permissions.ORDERS_VIEW,
      },
      {
        title: 'Table Floor',
        href: '/tables',
        icon: SquareSlash,
        module: 'restaurant',
        requiredPermission: Permissions.TABLE_VIEW,
      },
      {
        title: 'Kitchen Display',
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
    ],
  },
  {
    title: 'Finance & Sales',
    items: [
      {
        title: 'Invoices & Bills',
        href: '/invoices',
        icon: Receipt,
        module: 'restaurant',
        requiredPermission: Permissions.INVOICE_CREATE,
      },
      {
        title: 'Sales Reports',
        href: '/reports',
        icon: BarChart3,
        module: 'restaurant',
        requiredPermission: Permissions.REPORTS_SALES_VIEW,
      },
    ],
  },
  {
    title: 'Hotel Operations',
    items: [
      {
        title: 'Rooms Overview',
        href: '/rooms',
        icon: Bed,
        module: 'hotel',
        requiredPermission: Permissions.ROOMS_VIEW,
      },
      {
        title: 'Reservations Desk',
        href: '/reservations',
        icon: CalendarCheck,
        module: 'hotel',
        requiredPermission: Permissions.RESERVATIONS_VIEW,
      },
      {
        title: 'Guest Directory',
        href: '/guests',
        icon: Contact,
        module: 'hotel',
        requiredPermission: Permissions.GUESTS_MANAGE,
      },
      {
        title: 'Room Types & Rates',
        href: '/room-types',
        icon: Layers,
        module: 'hotel',
        requiredPermission: Permissions.ROOMS_MANAGE,
      },
    ],
  },
  {
    title: 'Future Modules (R3)',
    items: [
      {
        title: 'Café Quick POS',
        href: '/cafe',
        icon: Coffee,
        module: 'cafe',
        badge: 'R3',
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
