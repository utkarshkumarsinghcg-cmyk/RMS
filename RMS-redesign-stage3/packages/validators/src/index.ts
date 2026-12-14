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
  RestaurantUsageType,
} from '@rms/constants';

/**
 * Common Helpers
 */
export const mongoIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');
export const paiseSchema = z.number().int().nonnegative('Amount must be non-negative integer paise').max(100_000_000, 'Amount exceeds maximum limit');
export const idParamSchema = z.object({ id: mongoIdSchema });
export const roomIdParamSchema = z.object({ roomId: mongoIdSchema });
export const safeDateStringSchema = z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
  message: 'Invalid date format',
});
export const booleanQuerySchema = z.preprocess((val) => {
  if (val === 'true' || val === true) return true;
  if (val === 'false' || val === false) return false;
  return val;
}, z.boolean());

/**
 * Pagination & Search Query Schema
 */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(100).optional(),
  status: z.string().optional(),
  categoryId: mongoIdSchema.optional(),
});

/**
 * Auth Schemas
 */
const currencyCodeSchema = z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD']);
const usageTypeSchema = z.nativeEnum(RestaurantUsageType);
const brandingSchema = z.object({
  tagline: z.string().max(120).trim().optional(),
  logoUrl: z
    .string()
    .url()
    .refine((u) => /^https?:\/\//i.test(u), 'Logo URL must use http/https')
    .optional()
    .or(z.literal('')),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Primary color must be a valid 6-digit hex color')
    .optional(),
  receiptFooter: z.string().max(200).trim().optional(),
});
const businessFeaturesSchema = z.object({
  dineIn: z.boolean(),
  qsr: z.boolean(),
  qrOrdering: z.boolean(),
  kitchenDisplay: z.boolean(),
  reservations: z.boolean(),
  reports: z.boolean(),
});
const kitchenStationSchema = z.object({
  id: z
    .string()
    .min(2)
    .max(30)
    .regex(/^[a-z0-9_-]+$/, 'Station ID must contain lowercase letters, numbers, - or _'),
  label: z.string().min(1).max(40).trim(),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().optional(),
  businessName: z.string().min(2, 'Business name must be at least 2 characters').optional(),
  usageType: usageTypeSchema.optional(),
  currency: currencyCodeSchema.optional(),
  timezone: z.string().min(2).max(60).optional(),
  tagline: z.string().max(120).trim().optional(),
  branchName: z.string().min(2).max(80).trim().optional(),
  branchAddress: z.string().min(3).max(200).trim().optional(),
  branchPhone: z.string().min(5).max(30).trim().optional(),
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
  newPassword: z.string().min(8, 'Password must be at least 8 characters long').max(72, 'Password too long'),
});

export const acceptInviteSchema = z.object({
  token: z.string().min(1, 'Invite token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters long').max(72, 'Password too long'),
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
});

/**
 * Business & Branch Schemas
 */
const businessBaseSchema = z.object({
  name: z.string().min(2),
  currency: z.string(),
  timezone: z.string(),
  taxSettings: z.object({
    gstin: z.string().optional(),
    taxRatePercent: z.number().min(0).max(100),
    serviceChargePercent: z.number().min(0).max(100),
  }),
  modules: z.object({
    restaurant: z.boolean(),
    hotel: z.boolean(),
    cafe: z.boolean(),
  }),
});

export const createBusinessSchema = z.object({
  name: z.string().min(2),
  usageType: usageTypeSchema.default(RestaurantUsageType.DINE_IN),
  currency: currencyCodeSchema.default('INR'),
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
  branding: brandingSchema.optional(),
  features: businessFeaturesSchema.optional(),
  kitchenStations: z.array(kitchenStationSchema).min(1).max(12).optional(),
});

export const updateBusinessSchema = z.object({
  name: z.string().min(2).optional(),
  usageType: usageTypeSchema.optional(),
  currency: currencyCodeSchema.optional(),
  timezone: z.string().optional(),
  taxSettings: businessBaseSchema.shape.taxSettings.partial().optional(),
  modules: businessBaseSchema.shape.modules.partial().optional(),
  branding: brandingSchema.partial().optional(),
  features: businessFeaturesSchema.partial().optional(),
  kitchenStations: z.array(kitchenStationSchema).min(1).max(12).optional(),
});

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
  initialPassword: z.string().min(8, 'Password must be at least 8 characters').max(72).optional(),
});

export const updateStaffRoleSchema = z.object({
  role: z.nativeEnum(SystemRoles),
  assignedBranchIds: z.array(mongoIdSchema).optional(),
  reason: z.string().min(3, 'Audit reason required for role modification'),
});

export const checkInAttendanceSchema = z.object({
  branchId: mongoIdSchema.optional(),
  photoUrl: z
    .string()
    .min(1, 'Selfie photo URL is required')
    .refine(
      (val) => val.startsWith('https://') || val.startsWith('http://') || val.startsWith('data:image/'),
      'Invalid photo URL scheme'
    ),
  location: z
    .object({
      address: z.string().min(2).max(200).optional(),
      latitude: z.number().min(-90).max(90).optional(),
      longitude: z.number().min(-180).max(180).optional(),
    })
    .optional(),
  notes: z.string().max(300).optional(),
});

/**
 * Category Schemas
 */
export const createCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required').trim(),
  sortOrder: z.coerce.number().int().default(0),
  branchId: mongoIdSchema.optional(),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required').trim().optional(),
  sortOrder: z.coerce.number().int().optional(),
  branchId: mongoIdSchema.optional(),
  isActive: z.boolean().optional(),
});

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
  station: z.string().min(1).max(60).trim().default('kitchen'),
  isVeg: z.boolean().default(true),
  prepTimeMinutes: z.coerce.number().int().min(1).max(180).default(15),
  calories: z.coerce.number().int().min(0).max(5000).optional(),
  isPopular: z.boolean().default(false),
  imageUrl: z.string().url().refine((u) => /^https?:\/\//i.test(u), 'Image URL must use http/https').optional().or(z.literal('')),
  isAvailable: z.boolean().default(true),
  modifierGroupIds: z.array(mongoIdSchema).default([]),
});

export const updateMenuItemSchema = z.object({
  categoryId: mongoIdSchema.optional(),
  branchId: mongoIdSchema.optional(),
  name: z.string().min(1, 'Item name is required').trim().optional(),
  description: z.string().optional(),
  priceInPaise: paiseSchema.optional(),
  taxCategory: z.enum(['standard', 'exempt', 'special']).optional(),
  station: z.string().min(1).max(60).trim().optional(),
  isVeg: z.boolean().optional(),
  prepTimeMinutes: z.coerce.number().int().min(1).max(180).optional(),
  calories: z.coerce.number().int().min(0).max(5000).optional(),
  isPopular: z.boolean().optional(),
  imageUrl: z.string().url().refine((u) => /^https?:\/\//i.test(u), 'Image URL must use http/https').optional().or(z.literal('')),
  isAvailable: z.boolean().optional(),
  modifierGroupIds: z.array(mongoIdSchema).optional(),
});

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

export const updateModifierGroupSchema = z.object({
  name: z.string().min(1, 'Modifier group name is required').trim().optional(),
  branchId: mongoIdSchema.optional(),
  selectionType: z.enum(['single', 'multiple']).optional(),
  minSelections: z.coerce.number().int().min(0).optional(),
  maxSelections: z.coerce.number().int().min(1).optional(),
  options: z.array(modifierOptionSchema).min(1, 'At least one option is required').optional(),
});

/**
 * Table Schema
 */
export const createTableSchema = z.object({
  number: z.string().min(1),
  capacity: z.number().int().min(1).max(50),
  floor: z.string().min(1).default('Main Floor'),
});

export const updateTableSchema = z.object({
  number: z.string().min(1).optional(),
  capacity: z.number().int().min(1).max(50).optional(),
  floor: z.string().min(1).optional(),
});

export const updateTableStatusSchema = z.object({
  status: z.nativeEnum(TableStatus),
});

/**
 * Order Schemas
 */
export const orderItemModifierSchema = z.object({
  modifierGroupId: mongoIdSchema.optional(),
  modifierOptionId: mongoIdSchema.optional(),
  name: z.string().min(1).optional(),
  optionName: z.string().min(1).optional(),
  priceInPaise: paiseSchema.optional(),
}).refine(
  (m) => (Boolean(m.modifierGroupId) && Boolean(m.modifierOptionId)) || (Boolean(m.name) && Boolean(m.optionName)),
  'Modifier must provide either (modifierGroupId, modifierOptionId) or (name, optionName)'
);

export const createOrderItemSchema = z.object({
  menuItemId: mongoIdSchema,
  quantity: z.number().int().min(1).max(1000),
  modifiers: z.array(orderItemModifierSchema).default([]),
  notes: z.string().max(500).optional(),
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
  idempotencyKey: z.string().min(1).optional(),
});

export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
  orderType: z.enum(['dine_in', 'takeaway', 'delivery', 'room_service']).optional(),
  tableId: mongoIdSchema.optional(),
  search: z.string().max(100).optional(),
});

export const listKotQuerySchema = z.object({
  status: z.string().optional(),
  station: z.string().max(60).optional(),
  orderId: mongoIdSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const listAuditLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  entityType: z.string().max(60).optional(),
  action: z.string().max(80).optional(),
});

export const listInvoicesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(InvoiceStatus).optional(),
  orderId: mongoIdSchema.optional(),
  search: z.string().max(100).optional(),
});

/**
 * Sales & Reporting Schemas (Sunday 17)
 */
export const salesReportQuerySchema = z.object({
  startDate: safeDateStringSchema.optional(),
  endDate: safeDateStringSchema.optional(),
  branchId: mongoIdSchema.optional(),
  groupBy: z.enum(['day', 'week', 'month']).default('day'),
});

export const dashboardKpiQuerySchema = z.object({
  date: safeDateStringSchema.optional(),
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
  photos: z.array(z.string().url().refine((u) => /^https?:\/\//i.test(u), 'Photo URL must use http/https')).optional(),
  isActive: z.boolean().default(true),
});

export const updateRoomTypeSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  code: z.string().min(1, 'Code is required').optional(),
  description: z.string().optional(),
  basePriceInPaise: paiseSchema.min(1, 'Base price must be greater than zero').optional(),
  maxAdults: z.number().int().min(1).optional(),
  maxChildren: z.number().int().min(0).optional(),
  amenities: z.array(z.string()).optional(),
  photos: z.array(z.string().url().refine((u) => /^https?:\/\//i.test(u), 'Photo URL must use http/https')).optional(),
  isActive: z.boolean().optional(),
});

export const listRoomTypesQuerySchema = z.object({
  isActive: booleanQuerySchema.optional(),
  search: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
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

export const updateRoomSchema = z.object({
  roomNumber: z.string().min(1, 'Room number is required').optional(),
  floor: z.string().min(1, 'Floor is required').optional(),
  roomTypeId: mongoIdSchema.optional(),
  status: z.nativeEnum(RoomStatus).optional(),
  keyCardCode: z.string().optional(),
  notes: z.string().optional(),
  isActive: z.boolean().optional(),
});

export const updateRoomStatusSchema = z.object({
  status: z.nativeEnum(RoomStatus),
  notes: z.string().optional(),
});

export const listRoomsQuerySchema = z.object({
  roomTypeId: mongoIdSchema.optional(),
  floor: z.string().optional(),
  status: z.nativeEnum(RoomStatus).optional(),
  search: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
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

export const updateGuestSchema = z.object({
  name: z.string().min(2, 'Guest name is required').optional(),
  phone: z.string().min(10, 'Valid 10+ digit phone number is required').optional(),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  idProofType: z.nativeEnum(GuestIdProofType).optional(),
  idProofNumber: z.string().optional(),
  address: z.string().optional(),
  nationality: z.string().optional(),
  vipStatus: z.boolean().optional(),
  notes: z.string().optional(),
});

export const listGuestsQuerySchema = z.object({
  search: z.string().max(100).optional(),
  vipStatus: booleanQuerySchema.optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const cancelReservationSchema = z.object({
  reason: z.string().min(2).max(300).optional(),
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
  checkInDate: safeDateStringSchema,
  checkOutDate: safeDateStringSchema,
  roomTypeId: mongoIdSchema.optional(),
});

export const listReservationsQuerySchema = z.object({
  status: z.nativeEnum(ReservationStatus).optional(),
  roomTypeId: mongoIdSchema.optional(),
  roomId: mongoIdSchema.optional(),
  startDate: safeDateStringSchema.optional(),
  endDate: safeDateStringSchema.optional(),
  search: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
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
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const listAttendanceQuerySchema = z.object({
  branchId: mongoIdSchema.optional(),
});

export const listMenuItemsQuerySchema = z.object({
  categoryId: mongoIdSchema.optional(),
  search: z.string().max(100).optional(),
  status: z.enum(['available', 'unavailable', 'all']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

/**
 * Public QR Dining Schemas (Tenant-Scoped by Table / Branch)
 */
export const publicCreateOrderSchema = z.object({
  customerName: z.string().min(1).max(80).trim().optional(),
  customerPhone: z.string().min(7).max(20).trim().optional(),
  notes: z.string().max(300).trim().optional(),
  items: z
    .array(
      z.object({
        menuItemId: mongoIdSchema,
        quantity: z.number().int().min(1).max(50),
        modifiers: z
          .array(
            z.object({
              modifierGroupId: mongoIdSchema.optional(),
              modifierOptionId: mongoIdSchema.optional(),
              name: z.string().optional(),
              optionName: z.string().optional(),
            })
          )
          .default([]),
        notes: z.string().max(200).optional(),
      })
    )
    .min(1, 'Order must contain at least one item'),
});

export const publicServiceRequestSchema = z.object({
  type: z.enum(['water', 'call_waiter', 'bill', 'cutlery', 'clean', 'other']),
  label: z.string().min(1).max(80).trim(),
  note: z.string().max(200).trim().optional(),
});

/* ------------------------------------------------------------------ *
 * Additive endpoints: discounts, invoice void, attendance check-out,
 * notification history.
 * ------------------------------------------------------------------ */

const reasonText = z
  .string()
  .trim()
  .min(3, 'A reason of at least 3 characters is required')
  .max(200, 'Reason must be 200 characters or fewer');

/** Percent discounts allow up to 2 decimal places (e.g. 7.5). Flat discounts are integer paise. */
export const applyOrderDiscountSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('percent'),
    value: z
      .number()
      .gt(0, 'Percent must be greater than 0')
      .max(100, 'Percent cannot exceed 100')
      .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-9, 'Percent supports at most 2 decimal places'),
    reason: reasonText,
  }),
  z.object({
    type: z.literal('flat'),
    value: z.number().int('Flat discount must be whole paise').positive('Flat discount must be greater than 0'),
    reason: reasonText,
  }),
]);

export const removeOrderDiscountSchema = z.object({ reason: reasonText });

export const voidInvoiceSchema = z.object({ reason: reasonText });

export const attendanceCheckOutSchema = z.object({
  notes: z.string().trim().max(500).optional(),
});

/** Manager closes a colleague's forgotten shift. */
export const closeAttendanceSchema = z.object({ reason: reasonText });

export const listNotificationsQuerySchema = z.object({
  status: z.enum(['open', 'acknowledged', 'all']).default('open'),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
