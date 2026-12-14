import {
  SystemRole,
  Permission,
  OrderStatus,
  KotStatus,
  TableStatus,
  InvoiceStatus,
  PaymentStatus,
  PaymentMethod,
  RoomStatus,
  ReservationStatus,
  ReservationSource,
  GuestIdProofType,
  HousekeepingTaskType,
  HousekeepingTaskPriority,
  HousekeepingTaskStatus,
} from '@rms/constants';

/**
 * Verified Tenant Auth Scope attached by middleware
 */
export interface AuthScope {
  userId: string;
  businessId: string;
  branchIds: string[];
  activeBranchId: string;
  role: SystemRole | string;
  permissions: Permission[];
}

/**
 * Standard API Response Envelope
 */
export interface ApiResponse<T = unknown> {
  success: true;
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
  };
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[] | unknown;
  };
}

/**
 * User Entity
 */
export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Business Entity
 */
export interface BusinessBranding {
  tagline?: string;
  logoUrl?: string;
  primaryColor?: string;
  receiptFooter?: string;
}

export interface BusinessFeatures {
  dineIn: boolean;
  qsr: boolean;
  qrOrdering: boolean;
  kitchenDisplay: boolean;
  reservations: boolean;
  reports: boolean;
}

export interface BusinessKitchenStation {
  id: string;
  label: string;
}

export interface Business {
  id: string;
  name: string;
  usageType?: 'dine_in' | 'qsr' | 'cafe' | 'cloud_kitchen' | 'hotel_restaurant';
  currency: string;
  timezone: string;
  taxSettings: {
    gstin?: string;
    taxRatePercent: number;
    serviceChargePercent?: number;
  };
  modules: {
    restaurant: boolean;
    hotel: boolean;
    cafe: boolean;
  };
  branding?: BusinessBranding;
  features?: BusinessFeatures;
  kitchenStations?: BusinessKitchenStation[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Branch Entity
 */
export interface Branch {
  id: string;
  businessId: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Membership Entity
 */
export interface Membership {
  id: string;
  userId: string;
  businessId: string;
  role: SystemRole | string;
  assignedBranchIds: string[];
  status: 'active' | 'invited' | 'suspended';
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Category Entity
 */
export interface Category {
  id: string;
  businessId: string;
  branchId?: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Modifier Group & Options Entity (FR-MENU-02)
 */
export interface ModifierOption {
  name: string;
  priceInPaise: number;
  isAvailable: boolean;
}

export interface ModifierGroup {
  id: string;
  businessId: string;
  branchId?: string;
  name: string;
  selectionType: 'single' | 'multiple';
  minSelections: number;
  maxSelections: number;
  options: ModifierOption[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Menu Item Entity
 */
export interface MenuItem {
  id: string;
  businessId: string;
  branchId?: string;
  categoryId: string;
  name: string;
  description?: string;
  priceInPaise: number;
  taxCategory: 'standard' | 'exempt' | 'special';
  station?: string;
  isVeg?: boolean;
  prepTimeMinutes?: number;
  calories?: number;
  isPopular?: boolean;
  imageUrl?: string;
  isAvailable: boolean;
  modifierGroupIds?: string[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Menu Item Snapshot for Orders
 */
export interface OrderItemSnapshot {
  menuItemId: string;
  nameSnapshot: string;
  priceSnapshot: number; // Integer paise
  taxRateSnapshot: number;
  quantity: number;
  modifiers: {
    name: string;
    optionName: string;
    priceInPaise: number;
  }[];
  notes?: string;
  kitchenStatus: KotStatus;
}

/**
 * Order Entity
 */
export interface Order {
  id: string;
  businessId: string;
  branchId: string;
  tableId?: string;
  roomId?: string;
  reservationId?: string;
  orderNumber: string;
  orderType: 'dine_in' | 'takeaway' | 'delivery' | 'room_service';
  status: OrderStatus;
  items: OrderItemSnapshot[];
  subtotal: number;
  taxTotal: number;
  serviceCharge: number;
  discountTotal: number;
  grandTotal: number;
  idempotencyKey?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * KOT Ticket Entity
 */
export interface KotTicket {
  id: string;
  businessId: string;
  branchId: string;
  orderId: string;
  ticketNumber: string;
  station: string;
  items: OrderItemSnapshot[];
  status: KotStatus;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Table Entity
 */
export interface Table {
  id: string;
  businessId: string;
  branchId: string;
  number: string;
  capacity: number;
  floor: string;
  status: TableStatus;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Invoice Item Snapshot (FR-BILL-01, Rule #5)
 */
export interface InvoiceItemSnapshot {
  menuItemId: string;
  nameSnapshot: string;
  priceSnapshot: number; // Integer paise
  taxRateSnapshot: number;
  quantity: number;
  modifiers: {
    name: string;
    optionName: string;
    priceInPaise: number;
  }[];
  lineSubtotal: number;
  lineTax: number;
  lineTotal: number;
}

/**
 * Invoice Entity (Sunday 12, Gate 2)
 */
export interface Invoice {
  id: string;
  businessId: string;
  branchId: string;
  orderId: string;
  invoiceNumber: string;
  customerName?: string;
  customerPhone?: string;
  items: InvoiceItemSnapshot[];
  subtotal: number;
  taxTotal: number;
  serviceCharge: number;
  discountTotal: number;
  grandTotal: number;
  paidAmount: number;
  status: InvoiceStatus;
  issuedAt: Date;
  settledAt?: Date;
  idempotencyKey?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Refund Record Entity (Rule #4, Rule #8, FR-BILL-06)
 */
export interface RefundRecord {
  id: string;
  businessId: string;
  branchId: string;
  invoiceId: string;
  paymentId: string;
  amount: number;
  reason: string;
  approvedBy: string;
  createdAt: Date;
}

/**
 * Payment Entity
 */
export interface Payment {
  id: string;
  businessId: string;
  branchId: string;
  invoiceId: string;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  reference?: string;
  recordedBy: string;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Audit Log Entity
 */
export interface AuditLog {
  id: string;
  businessId: string;
  branchId?: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  reason: string;
  createdAt: Date;
}

/**
 * Reporting Entities (Sunday 17)
 */
export interface SalesReportSummary {
  period: {
    startDate: string;
    endDate: string;
  };
  grossSalesPaise: number;
  netSalesPaise: number;
  taxTotalPaise: number;
  serviceChargePaise: number;
  discountTotalPaise: number;
  totalPaidPaise: number;
  totalRefundedPaise: number;
  ordersCount: number;
  settledOrdersCount: number;
  invoicesCount: number;
  paymentsByMethod: Record<PaymentMethod, { amountPaise: number; count: number }>;
  breakdown: Array<{
    date: string;
    salesPaise: number;
    ordersCount: number;
    taxPaise: number;
  }>;
}

export interface DashboardKpiSummary {
  todayRevenuePaise: number;
  todayOrdersCount: number;
  activeOrdersCount: number;
  tableOccupancy: {
    total: number;
    occupied: number;
    billRequested: number;
    free: number;
    occupancyRatePercentage: number;
  };
  kitchenTickets: {
    total: number;
    new: number;
    preparing: number;
    ready: number;
  };
}

/**
 * Hotel Room Type Entity (Sunday 18, Release 2)
 */
export interface RoomType {
  id: string;
  businessId: string;
  name: string;
  code: string;
  description?: string;
  basePriceInPaise: number; // Integer paise (Rule #3)
  maxAdults: number;
  maxChildren: number;
  amenities: string[];
  photos?: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Hotel Room Entity (Sunday 18, Release 2)
 */
export interface Room {
  id: string;
  businessId: string;
  branchId: string;
  roomNumber: string;
  floor: string;
  roomTypeId: string | RoomType;
  status: RoomStatus;
  keyCardCode?: string;
  notes?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Hotel Guest Profile Entity (Sunday 19, Release 2)
 */
export interface Guest {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  email?: string;
  idProofType?: GuestIdProofType;
  idProofNumber?: string;
  address?: string;
  nationality?: string;
  vipStatus?: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Hotel Reservation Entity (Sunday 19, Release 2)
 */
export interface Reservation {
  id: string;
  businessId: string;
  branchId: string;
  reservationNumber: string;
  guestId: string | Guest;
  guestSnapshot: {
    name: string;
    phone: string;
    email?: string;
    idProofType?: GuestIdProofType;
    idProofNumber?: string;
  };
  roomTypeId: string | RoomType;
  roomId?: string | Room;
  checkInDate: Date;
  checkOutDate: Date;
  adults: number;
  children: number;
  status: ReservationStatus;
  source: ReservationSource;
  roomRateInPaise: number; // Integer paise per night (Rule #3)
  totalNights: number;
  totalAmountInPaise: number; // Integer paise
  advancePaidInPaise: number; // Integer paise
  balanceAmountInPaise: number; // Integer paise
  specialRequests?: string;
  actualCheckInAt?: Date;
  actualCheckOutAt?: Date;
  invoiceId?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Housekeeping Task Entity (Sunday 20, Release 2)
 */
export interface HousekeepingTask {
  id: string;
  businessId: string;
  branchId: string;
  roomId: string | Room;
  taskType: HousekeepingTaskType;
  priority: HousekeepingTaskPriority;
  status: HousekeepingTaskStatus;
  assignedTo?: string | User;
  checklist: { item: string; completed: boolean }[];
  notes?: string;
  startedAt?: Date;
  completedAt?: Date;
  verifiedBy?: string;
  verifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Hotel Room Folio (Sunday 20, Release 2)
 */
export interface RoomFolioItem {
  id: string;
  type: 'room_charge' | 'room_service_order' | 'laundry' | 'minibar' | 'other';
  description: string;
  amountInPaise: number; // Rule #3
  date: Date;
  referenceId?: string;
}

export interface RoomFolioSummary {
  reservationId: string;
  reservationNumber: string;
  roomId: string;
  roomNumber: string;
  guestName: string;
  totalChargesInPaise: number; // Rule #3
  advancePaidInPaise: number; // Rule #3
  balanceDueInPaise: number; // Rule #3
  items: RoomFolioItem[];
}

/* ------------------------------------------------------------------ *
 * Additive API: discounts, invoice void, notification history.
 * ------------------------------------------------------------------ */

/** Present on an order only while a discount is applied. Amounts are integer paise. */
export interface OrderDiscountDTO {
  type: 'percent' | 'flat';
  /** Percent (0-100, max 2dp) or integer paise, matching `type`. */
  value: number;
  /** Paise actually deducted from the subtotal. */
  amount: number;
  reason: string;
  appliedBy: string;
  appliedAt: string;
  /** Set when the discount exceeded the approval threshold and a manager/owner applied it. */
  approvedBy?: string;
}

export type NotificationStatus = 'open' | 'acknowledged';

export interface NotificationDTO {
  id: string;
  type: 'service_request';
  /** water | call_waiter | bill | cutlery | clean | other */
  kind: string;
  title: string;
  body?: string;
  tableId?: string;
  tableNumber?: string;
  floor?: string;
  status: NotificationStatus;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  createdAt: string;
}
