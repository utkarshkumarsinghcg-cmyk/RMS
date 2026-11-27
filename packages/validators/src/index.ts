import { z } from 'zod';
import {
  OrderStatus,
  KotStatus,
  TableStatus,
  InvoiceStatus,
  PaymentMethod,
  RoomStatus,
  ReservationStatus,
  ReservationSource,
  GuestIdProofType,
  HousekeepingTaskType,
  HousekeepingTaskPriority,
  HousekeepingTaskStatus,
  SystemRoles,
} from '@rms/constants';

/**
 * Common Helpers
 */
export const mongoIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');
export const paiseSchema = z.number().int().nonnegative('Amount must be non-negative integer paise');

/**
 * Pagination & Search Query Schema
 */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.string().optional(),
  categoryId: mongoIdSchema.optional(),
});

/**
 * Auth Schemas
 */
export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().optional(),
  businessName: z.string().min(2, 'Business name must be at least 2 characters').optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters long'),
});

/**
 * Business & Branch Schemas
 */
export const createBusinessSchema = z.object({
  name: z.string().min(2),
  currency: z.string().default('INR'),
  timezone: z.string().default('Asia/Kolkata'),
  taxSettings: z.object({
    gstin: z.string().optional(),
    taxRatePercent: z.number().min(0).max(100).default(5),
    serviceChargePercent: z.number().min(0).max(100).default(0),
  }),
  modules: z.object({
    restaurant: z.boolean().default(true),
    hotel: z.boolean().default(false),
    cafe: z.boolean().default(false),
  }).default({ restaurant: true, hotel: false, cafe: false }),
});

export const updateBusinessSchema = createBusinessSchema.partial();

export const createBranchSchema = z.object({
  name: z.string().min(2),
  code: z.string().min(2).max(10).toUpperCase(),
  address: z.string().min(5),
  phone: z.string().min(7),
});

export const updateBranchSchema = createBranchSchema.partial();

export const switchBranchSchema = z.object({
  branchId: mongoIdSchema,
});

/**
 * Staff & Role Schemas
 */
export const inviteStaffSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  phone: z.string().optional(),
  role: z.nativeEnum(SystemRoles),
  assignedBranchIds: z.array(mongoIdSchema).min(1, 'Must assign at least one branch'),
});

export const updateStaffRoleSchema = z.object({
  role: z.nativeEnum(SystemRoles),
  assignedBranchIds: z.array(mongoIdSchema).optional(),
  reason: z.string().min(3, 'Audit reason required for role modification'),
});

/**
 * Category Schemas
 */
export const createCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required').trim(),
  sortOrder: z.coerce.number().int().default(0),
  branchId: mongoIdSchema.optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

/**
 * Menu Item Schemas
 */
export const createMenuItemSchema = z.object({
  categoryId: mongoIdSchema,
  branchId: mongoIdSchema.optional(),
  name: z.string().min(1, 'Item name is required').trim(),
  description: z.string().optional(),
  priceInPaise: paiseSchema,
  taxCategory: z.enum(['standard', 'exempt', 'special']).default('standard'),
  imageUrl: z.string().url().optional().or(z.literal('')),
  isAvailable: z.boolean().default(true),
  modifierGroupIds: z.array(mongoIdSchema).default([]),
});

export const updateMenuItemSchema = createMenuItemSchema.partial();

export const updateAvailabilitySchema = z.object({
  isAvailable: z.boolean(),
});

/**
 * Modifier Group Schemas (FR-MENU-02)
 */
export const modifierOptionSchema = z.object({
  name: z.string().min(1, 'Option name is required').trim(),
  priceInPaise: paiseSchema.default(0),
  isAvailable: z.boolean().default(true),
});

export const createModifierGroupSchema = z.object({
  name: z.string().min(1, 'Modifier group name is required').trim(),
  branchId: mongoIdSchema.optional(),
  selectionType: z.enum(['single', 'multiple']).default('single'),
  minSelections: z.coerce.number().int().min(0).default(0),
  maxSelections: z.coerce.number().int().min(1).default(1),
  options: z.array(modifierOptionSchema).min(1, 'At least one option is required'),
});

export const updateModifierGroupSchema = createModifierGroupSchema.partial();

/**
 * Table Schema
 */
export const createTableSchema = z.object({
  number: z.string().min(1),
  capacity: z.number().int().min(1),
  floor: z.string().min(1).default('Main Floor'),
});

export const updateTableStatusSchema = z.object({
  status: z.nativeEnum(TableStatus),
});

/**
 * Order Schemas
 */
export const orderItemModifierSchema = z.object({
  name: z.string(),
  optionName: z.string(),
  priceInPaise: paiseSchema,
});

export const createOrderItemSchema = z.object({
  menuItemId: mongoIdSchema,
  quantity: z.number().int().min(1),
  modifiers: z.array(orderItemModifierSchema).default([]),
  notes: z.string().optional(),
});

export const createOrderSchema = z.object({
  tableId: mongoIdSchema.optional(),
  roomId: mongoIdSchema.optional(),
  reservationId: mongoIdSchema.optional(),
  orderType: z.enum(['dine_in', 'takeaway', 'delivery', 'room_service']).default('dine_in'),
  items: z.array(createOrderItemSchema).min(1, 'Order must contain at least one item'),
  idempotencyKey: z.string().min(1).optional(),
  notes: z.string().optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
  reason: z.string().optional(),
});

/**
 * KOT Ticket Status Schema
 */
export const updateKotStatusSchema = z.object({
  status: z.nativeEnum(KotStatus),
});

/**
 * Payment Schema
 */
export const recordPaymentSchema = z.object({
  invoiceId: mongoIdSchema,
  method: z.nativeEnum(PaymentMethod),
  amount: paiseSchema,
  reference: z.string().optional(),
  idempotencyKey: z.string().uuid().optional(),
});

/**
 * Billing & Invoice Schemas (Sunday 12, Gate 2)
 */
export const checkoutOrderSchema = z.object({
  customerName: z.string().optional(),
  customerPhone: z.string().optional(),
  idempotencyKey: z.string().min(1).optional(),
});

export const createPaymentSchema = z.object({
  method: z.nativeEnum(PaymentMethod),
  amount: paiseSchema.min(1, 'Payment amount must be greater than 0'),
  reference: z.string().optional(),
  idempotencyKey: z.string().min(1).optional(),
});

export const createRefundSchema = z.object({
  paymentId: mongoIdSchema,
  amount: paiseSchema.min(1, 'Refund amount must be greater than 0'),
  reason: z.string().min(3, 'Refund reason is mandatory for audit log (Rule #8)'),
});

export const listInvoicesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(InvoiceStatus).optional(),
  orderId: mongoIdSchema.optional(),
  search: z.string().optional(),
});

/**
 * Sales & Reporting Schemas (Sunday 17)
 */
export const salesReportQuerySchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  branchId: mongoIdSchema.optional(),
  groupBy: z.enum(['day', 'week', 'month']).default('day'),
});

export const dashboardKpiQuerySchema = z.object({
  date: z.string().optional(),
  branchId: mongoIdSchema.optional(),
});

/**
 * Hotel Room & RoomType Schemas (Sunday 18, Release 2)
 */
export const createRoomTypeSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  code: z.string().min(1, 'Code is required'),
  description: z.string().optional(),
  basePriceInPaise: paiseSchema.min(1, 'Base price must be greater than zero'),
  maxAdults: z.number().int().min(1).default(2),
  maxChildren: z.number().int().min(0).default(0),
  amenities: z.array(z.string()).default([]),
  photos: z.array(z.string()).optional(),
  isActive: z.boolean().default(true),
});

export const updateRoomTypeSchema = createRoomTypeSchema.partial();

export const listRoomTypesQuerySchema = z.object({
  isActive: z.coerce.boolean().optional(),
  search: z.string().optional(),
});

export const createRoomSchema = z.object({
  roomNumber: z.string().min(1, 'Room number is required'),
  floor: z.string().min(1, 'Floor is required').default('1st Floor'),
  roomTypeId: mongoIdSchema,
  status: z.nativeEnum(RoomStatus).default(RoomStatus.AVAILABLE),
  keyCardCode: z.string().optional(),
  notes: z.string().optional(),
  isActive: z.boolean().default(true),
});

export const updateRoomSchema = createRoomSchema.partial();

export const updateRoomStatusSchema = z.object({
  status: z.nativeEnum(RoomStatus),
  notes: z.string().optional(),
});

export const listRoomsQuerySchema = z.object({
  roomTypeId: mongoIdSchema.optional(),
  floor: z.string().optional(),
  status: z.nativeEnum(RoomStatus).optional(),
  search: z.string().optional(),
});

/**
 * Hotel Guest & Reservation Schemas (Sunday 19, Release 2)
 */
export const createGuestSchema = z.object({
  name: z.string().min(2, 'Guest name is required'),
  phone: z.string().min(10, 'Valid 10+ digit phone number is required'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  idProofType: z.nativeEnum(GuestIdProofType).optional(),
  idProofNumber: z.string().optional(),
  address: z.string().optional(),
  nationality: z.string().optional().default('Indian'),
  vipStatus: z.boolean().optional().default(false),
  notes: z.string().optional(),
});

export const updateGuestSchema = createGuestSchema.partial();

export const listGuestsQuerySchema = z.object({
  search: z.string().optional(),
  vipStatus: z.coerce.boolean().optional(),
});

export const createReservationSchema = z.object({
  guestId: mongoIdSchema.optional(),
  guest: z
    .object({
      name: z.string().min(2, 'Guest name is required'),
      phone: z.string().min(10, 'Valid 10+ digit phone number is required'),
      email: z.string().email('Invalid email address').optional().or(z.literal('')),
      idProofType: z.nativeEnum(GuestIdProofType).optional(),
      idProofNumber: z.string().optional(),
    })
    .optional(),
  roomTypeId: mongoIdSchema,
  roomId: mongoIdSchema.optional(),
  checkInDate: z.string().min(1, 'Check-in date is required'),
  checkOutDate: z.string().min(1, 'Check-out date is required'),
  adults: z.number().int().min(1, 'At least 1 adult required').default(1),
  children: z.number().int().min(0).default(0),
  source: z.nativeEnum(ReservationSource).default(ReservationSource.WALK_IN),
  advancePaidInPaise: paiseSchema.default(0),
  specialRequests: z.string().optional(),
});

export const updateReservationSchema = z.object({
  roomId: mongoIdSchema.optional().nullable(),
  checkInDate: z.string().optional(),
  checkOutDate: z.string().optional(),
  adults: z.number().int().min(1).optional(),
  children: z.number().int().min(0).optional(),
  source: z.nativeEnum(ReservationSource).optional(),
  specialRequests: z.string().optional(),
});

export const checkInReservationSchema = z.object({
  roomId: mongoIdSchema.optional(),
  notes: z.string().optional(),
});

export const checkOutReservationSchema = z.object({
  notes: z.string().optional(),
});

export const checkAvailabilityQuerySchema = z.object({
  checkInDate: z.string().min(1, 'Check-in date is required'),
  checkOutDate: z.string().min(1, 'Check-out date is required'),
  roomTypeId: mongoIdSchema.optional(),
});

export const listReservationsQuerySchema = z.object({
  status: z.nativeEnum(ReservationStatus).optional(),
  roomTypeId: mongoIdSchema.optional(),
  roomId: mongoIdSchema.optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  search: z.string().optional(),
});

/**
 * Housekeeping Task Schemas (Sunday 20, Release 2)
 */
export const createHousekeepingTaskSchema = z.object({
  roomId: mongoIdSchema,
  taskType: z.nativeEnum(HousekeepingTaskType).default(HousekeepingTaskType.CLEANING),
  priority: z.nativeEnum(HousekeepingTaskPriority).default(HousekeepingTaskPriority.MEDIUM),
  assignedTo: mongoIdSchema.optional(),
  checklist: z
    .array(
      z.object({
        item: z.string().min(1),
        completed: z.boolean().default(false),
      })
    )
    .optional(),
  notes: z.string().optional(),
});

export const updateHousekeepingTaskSchema = z.object({
  priority: z.nativeEnum(HousekeepingTaskPriority).optional(),
  assignedTo: mongoIdSchema.optional().nullable(),
  checklist: z
    .array(
      z.object({
        item: z.string().min(1),
        completed: z.boolean(),
      })
    )
    .optional(),
  notes: z.string().optional(),
});

export const transitionHousekeepingTaskStatusSchema = z.object({
  status: z.nativeEnum(HousekeepingTaskStatus),
  notes: z.string().optional(),
});

export const listHousekeepingTasksQuerySchema = z.object({
  status: z.nativeEnum(HousekeepingTaskStatus).optional(),
  taskType: z.nativeEnum(HousekeepingTaskType).optional(),
  priority: z.nativeEnum(HousekeepingTaskPriority).optional(),
  roomId: mongoIdSchema.optional(),
  assignedTo: mongoIdSchema.optional(),
});
