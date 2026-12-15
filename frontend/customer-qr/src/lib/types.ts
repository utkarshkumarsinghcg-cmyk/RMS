export interface Paginated<T> {
  items: T[];
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
    hasNextPage?: boolean;
    hasPrevPage?: boolean;
  };
}

export interface ApiAvailabilityRoom {
  id: string;
  roomNumber: string;
  floor: string;
  roomTypeId: string;
  roomTypeName: string;
  basePriceInPaise: number;
}

export interface ApiAvailability {
  checkInDate: string;
  checkOutDate: string;
  totalRooms: number;
  availableCount: number;
  availableRooms: ApiAvailabilityRoom[];
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  phone?: string;
}

export interface SessionScope {
  userId: string;
  businessId: string;
  branchIds: string[];
  activeBranchId: string;
  role: string;
  permissions: string[];
}

export interface SessionBranch {
  id: string;
  name: string;
  code: string;
  address?: string;
}

export interface Branding {
  tagline?: string;
  logoUrl?: string;
  primaryColor?: string;
  receiptFooter?: string;
}

export interface Features {
  dineIn: boolean;
  qsr: boolean;
  qrOrdering: boolean;
  kitchenDisplay: boolean;
  reservations: boolean;
  reports: boolean;
}

export interface KitchenStation {
  id: string;
  label: string;
}

export interface Business {
  id: string;
  name: string;
  usageType?: string;
  currency: string;
  timezone: string;
  taxSettings: {
    gstin?: string;
    taxRatePercent: number;
    serviceChargePercent?: number;
  };
  modules: { restaurant: boolean; hotel: boolean; cafe: boolean };
  branding?: Branding;
  features?: Features;
  kitchenStations?: KitchenStation[];
}

export interface SessionResponse {
  user: SessionUser;
  scope: SessionScope;
  business: Business | null;
  branches: SessionBranch[];
}

export interface OrderLineModifier {
  name: string;
  optionName: string;
  priceInPaise: number;
}

export interface ApiOrderItem {
  id?: string;
  menuItemId: string;
  name: string;
  priceInPaise: number;
  taxRatePercent: number;
  quantity: number;
  modifiers: OrderLineModifier[];
  notes?: string;
  kitchenStatus?: string;
}

export interface ApiOrder {
  id: string;
  orderNumber: string;
  orderType: 'dine_in' | 'takeaway' | 'delivery' | 'room_service';
  status: string;
  tableId?: string;
  tableName?: string;
  tableFloor?: string;
  items: ApiOrderItem[];
  subtotal: number;
  taxTotal: number;
  serviceCharge: number;
  discountTotal: number;
  grandTotal: number;
  idempotencyKey?: string;
  notes?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiTicketItem {
  menuItemId: string;
  name: string;
  quantity: number;
  modifiers: OrderLineModifier[];
  notes?: string;
  kitchenStatus: string;
}

export interface ApiTicket {
  id: string;
  orderId: string;
  ticketNumber: string;
  station: string;
  tableNumber?: string;
  orderType?: string;
  items: ApiTicketItem[];
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiTable {
  id: string;
  number: string;
  capacity: number;
  floor: string;
  status: string;
  currentOrderId?: string;
  updatedAt?: string;
}

export interface ApiCategory {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ApiModifierOption {
  id?: string;
  name: string;
  priceInPaise: number;
  isAvailable: boolean;
}

export interface ApiModifierGroup {
  id: string;
  name: string;
  selectionType: 'single' | 'multiple';
  minSelections: number;
  maxSelections: number;
  options: ApiModifierOption[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiMenuItem {
  id: string;
  categoryId: string;
  categoryName?: string;
  name: string;
  description?: string;
  priceInPaise: number;
  taxCategory: 'standard' | 'exempt' | 'special' | string;
  station?: string;
  isVeg?: boolean;
  prepTimeMinutes?: number;
  calories?: number;
  isPopular?: boolean;
  imageUrl?: string;
  isAvailable: boolean;
  modifierGroupIds?: string[];
  modifierGroups?: ApiModifierGroup[];
  createdAt?: string;
}

export interface ApiInvoiceItem {
  menuItemId: string;
  nameSnapshot: string;
  priceSnapshot: number;
  taxRateSnapshot: number;
  quantity: number;
  modifiers: OrderLineModifier[];
  lineSubtotal: number;
  lineTax: number;
  lineTotal: number;
}

export interface ApiPayment {
  id: string;
  invoiceId: string;
  orderId?: string;
  method: 'cash' | 'card' | 'upi' | string;
  amount: number;
  status: string;
  reference?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ApiRefund {
  id: string;
  paymentId: string;
  amount: number;
  reason: string;
  createdAt: string;
}

export interface ApiInvoice {
  id: string;
  orderId: string;
  invoiceNumber: string;
  customerName?: string;
  customerPhone?: string;
  items: ApiInvoiceItem[];
  subtotal: number;
  taxTotal: number;
  serviceCharge: number;
  discountTotal: number;
  grandTotal: number;
  paidAmount: number;
  status: string;
  issuedAt: string;
  settledAt?: string;
  createdAt: string;
  updatedAt: string;
  payments?: ApiPayment[];
  refunds?: ApiRefund[];
}

export interface ApiSalesReport {
  period: { startDate: string; endDate: string };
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
  paymentsByMethod: Record<string, { amountPaise: number; count: number }>;
  breakdown: Array<{ date: string; salesPaise: number; ordersCount: number; taxPaise: number }>;
}

export interface ApiDashboardKpi {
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

export interface ApiRoomType {
  id: string;
  name: string;
  code: string;
  description?: string;
  basePriceInPaise: number;
  maxAdults: number;
  maxChildren: number;
  amenities: string[];
  photos: string[];
  isActive: boolean;
  createdAt?: string;
}

export interface ApiRoom {
  id: string;
  roomNumber: string;
  floor: string;
  roomTypeId: string;
  roomType?: Pick<ApiRoomType, 'id' | 'name' | 'code' | 'basePriceInPaise'>;
  status: string;
  keyCardCode?: string;
  notes?: string;
  isActive: boolean;
}

export interface ApiGuest {
  id: string;
  name: string;
  phone: string;
  email?: string;
  idProofType?: string;
  idProofNumber?: string;
  address?: string;
  nationality?: string;
  vipStatus?: boolean;
  notes?: string;
  createdAt?: string;
}

export interface ApiReservation {
  id: string;
  reservationNumber: string;
  guestId: string | ApiGuest;
  guestSnapshot: {
    name: string;
    phone: string;
    email?: string;
    idProofType?: string;
    idProofNumber?: string;
  };
  roomTypeId: string | { id: string; name: string; code: string; basePriceInPaise: number };
  roomId?: string | { id: string; roomNumber: string; floor: string; status: string };
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  status: string;
  source: string;
  roomRateInPaise: number;
  totalNights: number;
  totalAmountInPaise: number;
  advancePaidInPaise: number;
  balanceAmountInPaise: number;
  specialRequests?: string;
  actualCheckInAt?: string;
  actualCheckOutAt?: string;
  createdAt?: string;
}

export interface ApiHousekeepingTask {
  id: string;
  roomId: string | { id: string; roomNumber: string; floor: string; status: string };
  taskType: string;
  priority: string;
  status: string;
  assignedTo?: string | { id: string; name: string; email: string };
  checklist: Array<{ item: string; completed: boolean }>;
  notes?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiFolio {
  hasActiveGuest: boolean;
  reservationId?: string;
  reservationNumber?: string;
  roomId: string;
  roomNumber: string;
  guestName?: string;
  guestPhone?: string;
  status?: string;
  totalChargesInPaise: number;
  advancePaidInPaise: number;
  balanceDueInPaise: number;
  items: Array<{
    id: string;
    type: string;
    description: string;
    amountInPaise: number;
    date: string;
    referenceId?: string;
  }>;
}

export interface ApiStaffMember {
  id: string;
  user: { id: string; email: string; name: string; phone?: string };
  role: string;
  assignedBranches: Array<{ id: string; name: string; code: string }>;
  status: string;
  createdAt: string;
}

export interface ApiAttendance {
  _id: string;
  branchName?: string;
  staffName?: string;
  staffEmail?: string;
  staffRole?: string;
  photoUrl?: string;
  location?: { address?: string; latitude?: number; longitude?: number };
  punchInTime: string;
  status: string;
  notes?: string;
}

export interface ApiBranch {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  isActive: boolean;
}

export interface PublicModifierGroup {
  id: string;
  name: string;
  selectionType: 'single' | 'multiple';
  minSelections: number;
  maxSelections: number;
  options: Array<{ id?: string; name: string; priceInPaise: number }>;
}

export interface PublicMenuItem {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string;
  priceInPaise: number;
  taxCategory: string;
  station: string;
  isVeg: boolean;
  prepTimeMinutes: number;
  calories?: number;
  isPopular: boolean;
  imageUrl: string;
  modifierGroups: PublicModifierGroup[];
}

export interface PublicTableMenu {
  restaurant: {
    businessId: string;
    name: string;
    usageType: string;
    currency: string;
    taxSettings: { taxRatePercent: number; serviceChargePercent: number };
    branding: Branding;
    features: { qrOrdering: boolean };
  };
  branch: { id: string; name: string; code: string; address: string };
  table: { id: string; number: string; floor: string; capacity: number; status: string };
  categories: Array<{ id: string; name: string; sortOrder: number }>;
  items: PublicMenuItem[];
}

export interface PublicOrderStatus {
  id: string;
  orderNumber: string;
  status: string;
  subtotal: number;
  taxTotal: number;
  serviceCharge: number;
  grandTotal: number;
  items: Array<{
    name: string;
    quantity: number;
    priceInPaise: number;
    modifiers: OrderLineModifier[];
    kitchenStatus: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface CartLine {
  key: string;
  menuItemId: string;
  name: string;
  priceInPaise: number;
  quantity: number;
  modifiers: Array<{ name: string; optionName: string; priceInPaise: number }>;
  notes?: string;
  station?: string;
}
