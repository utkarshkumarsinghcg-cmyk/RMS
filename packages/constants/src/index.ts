/**
 * Roles & System Templates
 */
export const SystemRoles = {
  PLATFORM_ADMIN: 'platform_admin',
  OWNER: 'owner',
  BRANCH_MANAGER: 'branch_manager',
  CASHIER: 'cashier',
  WAITER: 'waiter',
  CHEF: 'chef',
  RECEPTIONIST: 'receptionist',
  HOUSEKEEPING: 'housekeeping',
  INVENTORY_STAFF: 'inventory_staff',
} as const;

export type SystemRole = typeof SystemRoles[keyof typeof SystemRoles];

/**
 * Granular Permission Keys
 */
export const Permissions = {
  // Business & Branch
  BUSINESS_UPDATE: 'business.update',
  BRANCH_CREATE: 'branch.create',
  BRANCH_UPDATE: 'branch.update',
  STAFF_VIEW: 'staff.view',
  STAFF_INVITE: 'staff.invite',
  STAFF_UPDATE_ROLE: 'staff.update_role',
  STAFF_REMOVE: 'staff.remove',
  STAFF_ATTENDANCE_VIEW: 'staff.attendance.view',
  STAFF_ATTENDANCE_MANAGE: 'staff.attendance.manage',

  // Menu & Catalog
  MENU_VIEW: 'menu.view',
  MENU_MANAGE: 'menu.manage',

  // Tables
  TABLE_VIEW: 'table.view',
  TABLE_MANAGE: 'table.manage',
  TABLE_STATUS_UPDATE: 'table.status_update',

  // Orders
  ORDERS_VIEW: 'orders.view',
  ORDERS_CREATE: 'orders.create',
  ORDERS_UPDATE: 'orders.update',
  ORDERS_CANCEL: 'orders.cancel',
  ORDERS_DISCOUNT_APPLY: 'orders.discount.apply',
  ORDERS_DISCOUNT_APPROVE: 'orders.discount.approve',

  // Kitchen
  KITCHEN_VIEW: 'kitchen.view',
  KITCHEN_STATUS_UPDATE: 'kitchen.status_update',

  // Billing & Payments
  INVOICE_VIEW: 'invoice.view',
  INVOICE_CREATE: 'invoice.create',
  PAYMENTS_RECORD: 'payments.record',
  PAYMENTS_REFUND: 'payments.refund',
  INVOICE_VOID: 'invoice.void',

  // Reports & Audit
  REPORTS_SALES_VIEW: 'reports.sales.view',
  AUDIT_VIEW: 'audit.view',

  // Hotel (Release 2)
  ROOMS_VIEW: 'rooms.view',
  ROOMS_MANAGE: 'rooms.manage',
  ROOM_STATUS_UPDATE: 'rooms.status_update',
  RESERVATIONS_VIEW: 'reservations.view',
  RESERVATIONS_MANAGE: 'reservations.manage',
  GUESTS_MANAGE: 'guests.manage',
  HOUSEKEEPING_MANAGE: 'housekeeping.manage',
} as const;

export type Permission = typeof Permissions[keyof typeof Permissions];

/**
 * Default Role Permission Templates
 */
export const DefaultRolePermissions: Record<SystemRole, Permission[]> = {
  [SystemRoles.PLATFORM_ADMIN]: Object.values(Permissions),
  [SystemRoles.OWNER]: Object.values(Permissions),
  [SystemRoles.BRANCH_MANAGER]: [
    Permissions.BRANCH_UPDATE,
    Permissions.STAFF_VIEW,
    Permissions.STAFF_INVITE,
    Permissions.STAFF_ATTENDANCE_VIEW,
    Permissions.STAFF_ATTENDANCE_MANAGE,
    Permissions.MENU_VIEW,
    Permissions.MENU_MANAGE,
    Permissions.TABLE_VIEW,
    Permissions.TABLE_MANAGE,
    Permissions.TABLE_STATUS_UPDATE,
    Permissions.ORDERS_VIEW,
    Permissions.ORDERS_CREATE,
    Permissions.ORDERS_UPDATE,
    Permissions.ORDERS_CANCEL,
    Permissions.ORDERS_DISCOUNT_APPLY,
    Permissions.ORDERS_DISCOUNT_APPROVE,
    Permissions.KITCHEN_VIEW,
    Permissions.KITCHEN_STATUS_UPDATE,
    Permissions.INVOICE_VIEW,
    Permissions.INVOICE_CREATE,
    Permissions.PAYMENTS_RECORD,
    Permissions.PAYMENTS_REFUND,
    Permissions.INVOICE_VOID,
    Permissions.REPORTS_SALES_VIEW,
    Permissions.ROOMS_VIEW,
    Permissions.ROOMS_MANAGE,
    Permissions.ROOM_STATUS_UPDATE,
    Permissions.RESERVATIONS_VIEW,
    Permissions.RESERVATIONS_MANAGE,
    Permissions.GUESTS_MANAGE,
    Permissions.HOUSEKEEPING_MANAGE,
  ],
  [SystemRoles.CASHIER]: [
    Permissions.MENU_VIEW,
    Permissions.TABLE_VIEW,
    Permissions.ORDERS_VIEW,
    Permissions.ORDERS_CREATE,
    Permissions.ORDERS_UPDATE,
    Permissions.ORDERS_DISCOUNT_APPLY,
    Permissions.INVOICE_VIEW,
    Permissions.INVOICE_CREATE,
    Permissions.PAYMENTS_RECORD,
  ],
  [SystemRoles.WAITER]: [
    Permissions.MENU_VIEW,
    Permissions.TABLE_VIEW,
    Permissions.TABLE_STATUS_UPDATE,
    Permissions.ORDERS_VIEW,
    Permissions.ORDERS_CREATE,
    Permissions.ORDERS_UPDATE,
    Permissions.KITCHEN_VIEW,
    Permissions.STAFF_ATTENDANCE_MANAGE,
  ],
  [SystemRoles.CHEF]: [
    Permissions.MENU_VIEW,
    Permissions.KITCHEN_VIEW,
    Permissions.KITCHEN_STATUS_UPDATE,
    Permissions.STAFF_ATTENDANCE_MANAGE,
  ],
  [SystemRoles.RECEPTIONIST]: [
    Permissions.MENU_VIEW,
    Permissions.TABLE_VIEW,
    Permissions.ORDERS_VIEW,
    Permissions.ROOMS_VIEW,
    Permissions.ROOM_STATUS_UPDATE,
    Permissions.RESERVATIONS_VIEW,
    Permissions.RESERVATIONS_MANAGE,
    Permissions.GUESTS_MANAGE,
    Permissions.INVOICE_VIEW,
    Permissions.INVOICE_CREATE,
    Permissions.PAYMENTS_RECORD,
    Permissions.STAFF_ATTENDANCE_MANAGE,
  ],
  [SystemRoles.HOUSEKEEPING]: [
    Permissions.ROOMS_VIEW,
    Permissions.ROOM_STATUS_UPDATE,
    Permissions.HOUSEKEEPING_MANAGE,
  ],
  [SystemRoles.INVENTORY_STAFF]: [
    Permissions.MENU_VIEW,
  ],
};

/**
 * Lifecycle Status Enums
 */
export const OrderStatus = {
  DRAFT: 'draft',
  PLACED: 'placed',
  PREPARING: 'preparing',
  READY: 'ready',
  SERVED: 'served',
  CLOSED: 'closed',
  CANCELLED: 'cancelled',
} as const;

export type OrderStatus = typeof OrderStatus[keyof typeof OrderStatus];

export const KotStatus = {
  NEW: 'new',
  ACCEPTED: 'accepted',
  PREPARING: 'preparing',
  READY: 'ready',
  SERVED: 'served',
  CANCELLED: 'cancelled',
} as const;

export type KotStatus = typeof KotStatus[keyof typeof KotStatus];

export const TableStatus = {
  FREE: 'free',
  OCCUPIED: 'occupied',
  BILL_REQUESTED: 'bill_requested',
} as const;

export type TableStatus = typeof TableStatus[keyof typeof TableStatus];

export const InvoiceStatus = {
  PENDING: 'pending',
  PARTIALLY_PAID: 'partially_paid',
  PAID: 'paid',
  VOIDED: 'voided',
  REFUNDED: 'refunded',
} as const;

export type InvoiceStatus = typeof InvoiceStatus[keyof typeof InvoiceStatus];

export const PaymentStatus = {
  PENDING: 'pending',
  RECORDED: 'recorded',
  SETTLED: 'settled',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
  PARTIALLY_PAID: 'partially_paid',
  REFUNDED: 'refunded',
} as const;

export type PaymentStatus = typeof PaymentStatus[keyof typeof PaymentStatus];

export const PaymentMethod = {
  CASH: 'cash',
  CARD: 'card',
  UPI: 'upi',
} as const;

export type PaymentMethod = typeof PaymentMethod[keyof typeof PaymentMethod];

/**
 * Hotel Room Status (Sunday 18, Release 2)
 */
export const RoomStatus = {
  AVAILABLE: 'available',
  OCCUPIED: 'occupied',
  RESERVED: 'reserved',
  DIRTY: 'dirty',
  CLEANING: 'cleaning',
  OUT_OF_ORDER: 'out_of_order',
} as const;

export type RoomStatus = typeof RoomStatus[keyof typeof RoomStatus];

/**
 * Hotel Reservation Status (Sunday 19, Release 2)
 */
export const ReservationStatus = {
  UNCONFIRMED: 'unconfirmed',
  CONFIRMED: 'confirmed',
  CHECKED_IN: 'checked_in',
  CHECKED_OUT: 'checked_out',
  CANCELLED: 'cancelled',
  NO_SHOW: 'no_show',
} as const;

export type ReservationStatus = typeof ReservationStatus[keyof typeof ReservationStatus];

/**
 * Hotel Reservation Booking Sources
 */
export const ReservationSource = {
  WALK_IN: 'walk_in',
  PHONE: 'phone',
  DIRECT_WEB: 'direct_web',
  OTA: 'ota',
} as const;

export type ReservationSource = typeof ReservationSource[keyof typeof ReservationSource];

/**
 * Guest ID Proof Document Types (India KYC Compliance)
 */
export const GuestIdProofType = {
  AADHAAR: 'aadhaar',
  PASSPORT: 'passport',
  DRIVING_LICENSE: 'driving_license',
  VOTER_ID: 'voter_id',
  OTHER: 'other',
} as const;

export type GuestIdProofType = typeof GuestIdProofType[keyof typeof GuestIdProofType];

/**
 * Housekeeping Task Types (Sunday 20, Release 2)
 */
export const HousekeepingTaskType = {
  CLEANING: 'cleaning',
  DEEP_CLEAN: 'deep_clean',
  LINEN_CHANGE: 'linen_change',
  INSPECTION: 'inspection',
  MAINTENANCE: 'maintenance',
} as const;

export type HousekeepingTaskType = typeof HousekeepingTaskType[keyof typeof HousekeepingTaskType];

/**
 * Housekeeping Task Priorities
 */
export const HousekeepingTaskPriority = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent',
} as const;

export type HousekeepingTaskPriority =
  typeof HousekeepingTaskPriority[keyof typeof HousekeepingTaskPriority];

/**
 * Housekeeping Task Status
 */
export const HousekeepingTaskStatus = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  VERIFIED: 'verified',
} as const;

export type HousekeepingTaskStatus =
  typeof HousekeepingTaskStatus[keyof typeof HousekeepingTaskStatus];

/**
 * Realtime Socket.IO Event Names
 */
export const SocketEvents = {
  // Orders
  ORDER_CREATED: 'order.created',
  ORDER_UPDATED: 'order.updated',

  // Kitchen
  KITCHEN_TICKET_CREATED: 'kitchen.ticket.created',
  KITCHEN_TICKET_STATUS_CHANGED: 'kitchen.ticket.status_changed',

  // Table
  TABLE_STATUS_CHANGED: 'table.status_changed',

  // Hotel (Sunday 18 & 19 & 20)
  ROOM_STATUS_CHANGED: 'room.status_changed',
  RESERVATION_CREATED: 'reservation.created',
  RESERVATION_UPDATED: 'reservation.updated',
  RESERVATION_CHECKED_IN: 'reservation.checked_in',
  RESERVATION_CHECKED_OUT: 'reservation.checked_out',
  GUEST_CREATED: 'guest.created',
  HOUSEKEEPING_TASK_CREATED: 'housekeeping.task_created',
  HOUSEKEEPING_TASK_UPDATED: 'housekeeping.task_updated',
  ROOM_FOLIO_UPDATED: 'room_folio.updated',

  // Invoices & Payments (Sunday 12)
  INVOICE_CREATED: 'invoice.created',
  PAYMENT_RECORDED: 'payment.recorded',
  PAYMENT_SETTLED: 'payment.settled',

  // System
  NOTIFICATION_CREATED: 'notification.created',
} as const;

export type SocketEvent = typeof SocketEvents[keyof typeof SocketEvents];

/**
 * Shared integer-paise currency formatter (Rule #3).
 */
export function formatPaise(paise: number, options?: { showZeroDecimals?: boolean }): string {
  const safePaise = Number.isFinite(paise) ? Math.round(paise) : 0;
  const rupees = safePaise / 100;
  const showDecimals = options?.showZeroDecimals ?? true;
  return `₹${rupees.toLocaleString('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : safePaise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
