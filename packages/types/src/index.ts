import {
  SystemRole,
  Permission,
  OrderStatus,
  KotStatus,
  TableStatus,
  PaymentStatus,
  PaymentMethod,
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
export interface Business {
  id: string;
  name: string;
  currency: string; // e.g. "INR"
  timezone: string; // e.g. "Asia/Kolkata"
  taxSettings: {
    gstin?: string;
    taxRatePercent: number; // e.g. 5 for 5% GST
    serviceChargePercent?: number; // e.g. 5 for 5% service charge
  };
  modules: {
    restaurant: boolean;
    hotel: boolean;
    cafe: boolean;
  };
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
  code: string; // e.g. "MAIN", "DWTN"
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
 * Menu Item Snapshot for Orders
 */
export interface OrderItemSnapshot {
  menuItemId: string;
  nameSnapshot: string;
  priceSnapshot: number; // Integer paise
  taxRateSnapshot: number; // e.g. 5%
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
  orderNumber: string;
  orderType: 'dine_in' | 'takeaway' | 'delivery';
  status: OrderStatus;
  items: OrderItemSnapshot[];
  subtotal: number; // Integer paise
  taxTotal: number; // Integer paise
  serviceCharge: number; // Integer paise
  discountTotal: number; // Integer paise
  grandTotal: number; // Integer paise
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
  station: string; // default "main"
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
 * Payment Entity
 */
export interface Payment {
  id: string;
  businessId: string;
  branchId: string;
  invoiceId: string;
  method: PaymentMethod;
  amount: number; // Integer paise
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
