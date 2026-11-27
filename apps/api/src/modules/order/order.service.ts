import { Types } from 'mongoose';
import { OrderModel, IOrderItemSnapshot } from '../../models/Order.model';
import { MenuItemModel } from '../../models/MenuItem.model';
import { TableModel } from '../../models/Table.model';
import { BusinessModel } from '../../models/Business.model';
import { BranchModel } from '../../models/Branch.model';
import { AuthScope } from '@rms/types';
import { OrderStatus, KotStatus, TableStatus, SocketEvents } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { emitToBranchRoom } from '../../realtime/socket';
import { KotService } from '../kot/kot.service';

export interface CreateOrderDTO {
  tableId?: string;
  orderType?: 'dine_in' | 'takeaway' | 'delivery';
  items: {
    menuItemId: string;
    quantity: number;
    modifiers?: {
      name: string;
      optionName: string;
      priceInPaise: number;
    }[];
    notes?: string;
  }[];
  idempotencyKey?: string;
  notes?: string;
}

export interface ListOrdersQuery {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  orderType?: 'dine_in' | 'takeaway' | 'delivery';
  tableId?: string;
  search?: string;
}

// Order Finite State Machine
const VALID_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.DRAFT]: [OrderStatus.PLACED, OrderStatus.CANCELLED],
  [OrderStatus.PLACED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [OrderStatus.READY, OrderStatus.CANCELLED],
  [OrderStatus.READY]: [OrderStatus.SERVED, OrderStatus.CANCELLED],
  [OrderStatus.SERVED]: [OrderStatus.CLOSED],
  [OrderStatus.CLOSED]: [],
  [OrderStatus.CANCELLED]: [],
};

export class OrderService {
  /**
   * Create POS Order (FR-ORD-01, FR-ORD-02, FR-ORD-04)
   * Enforces:
   * 1. Idempotency Key deduplication (Rule #10)
   * 2. Server-authoritative paise pricing (Rule #1, Rule #3)
   * 3. Item availability verification (FR-MENU-03)
   * 4. Immutable item snapshots (Rule #5)
   * 5. Persist first, emit second (Rule #6)
   */
  public static async createOrder(dto: CreateOrderDTO, scope: AuthScope) {
    // 1. Idempotency Check (Rule #10)
    if (dto.idempotencyKey) {
      const existing = await OrderModel.findOne({
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        idempotencyKey: dto.idempotencyKey.trim(),
      });

      if (existing) {
        return this.formatOrder(existing);
      }
    }

    const orderType = dto.orderType || 'dine_in';

    // 2. Table validation (if dine_in or tableId provided)
    let tableDoc = null;
    if (dto.tableId) {
      tableDoc = await TableModel.findOne({
        _id: dto.tableId,
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
      });

      if (!tableDoc) {
        throw new AppError('Table not found in active branch', 404, 'TABLE_NOT_FOUND');
      }
    } else if (orderType === 'dine_in') {
      // Table is strongly recommended for dine_in
    }

    // 3. Fetch all requested MenuItems from DB
    const menuItemIds = dto.items.map((i) => i.menuItemId);
    const menuItems = await MenuItemModel.find({
      _id: { $in: menuItemIds },
      businessId: scope.businessId,
    });

    const itemMap = new Map<string, any>();
    menuItems.forEach((m) => itemMap.set(m._id.toString(), m));

    // 4. Fetch Tax and Service Charge settings from Business
    const business = await BusinessModel.findById(scope.businessId);
    const taxRatePercent = business?.taxSettings?.taxRatePercent ?? 5;
    const serviceChargePercent = business?.taxSettings?.serviceChargePercent ?? 0;

    // 5. Server-Authoritative Price Calculation & Snapshot Building
    let subtotal = 0;
    const snapshots: IOrderItemSnapshot[] = [];

    for (const line of dto.items) {
      const menuItem = itemMap.get(line.menuItemId);
      if (!menuItem) {
        throw new AppError(
          `Menu item with ID '${line.menuItemId}' not found in catalog`,
          404,
          'MENU_ITEM_NOT_FOUND'
        );
      }

      // Check item availability (FR-MENU-03)
      if (!menuItem.isAvailable) {
        throw new AppError(
          `Item '${menuItem.name}' is currently marked out of stock`,
          400,
          'ITEM_UNAVAILABLE'
        );
      }

      // Modifier price sum validation
      const modifiers = line.modifiers || [];
      let modifierSumInPaise = 0;
      for (const mod of modifiers) {
        if (!Number.isInteger(mod.priceInPaise) || mod.priceInPaise < 0) {
          throw new AppError('Modifier price must be a non-negative integer paise', 400, 'INVALID_PRICE');
        }
        modifierSumInPaise += mod.priceInPaise;
      }

      const unitPriceInPaise = menuItem.priceInPaise;
      const lineTotal = (unitPriceInPaise + modifierSumInPaise) * line.quantity;
      subtotal += lineTotal;

      snapshots.push({
        menuItemId: menuItem._id,
        nameSnapshot: menuItem.name,
        priceSnapshot: unitPriceInPaise,
        taxRateSnapshot: taxRatePercent,
        quantity: line.quantity,
        modifiers: modifiers.map((m) => ({
          name: m.name,
          optionName: m.optionName,
          priceInPaise: m.priceInPaise,
        })),
        notes: line.notes?.trim(),
        kitchenStatus: KotStatus.NEW,
      });
    }

    const taxTotal = Math.round(subtotal * (taxRatePercent / 100));
    const serviceCharge = Math.round(subtotal * (serviceChargePercent / 100));
    const discountTotal = 0;
    const grandTotal = subtotal + taxTotal + serviceCharge - discountTotal;

    // 6. Generate Human-Readable Order Number
    const branch = await BranchModel.findById(scope.activeBranchId);
    const branchCode = branch?.code || 'BR';
    const timestampTail = Date.now().toString().slice(-6);
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const orderNumber = `ORD-${branchCode}-${timestampTail}${randomSuffix}`;

    // 7. PERSIST ORDER FIRST (Rule #6)
    const order = await OrderModel.create({
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      tableId: dto.tableId ? new Types.ObjectId(dto.tableId) : undefined,
      orderNumber,
      orderType,
      status: OrderStatus.PLACED,
      items: snapshots,
      subtotal,
      taxTotal,
      serviceCharge,
      discountTotal,
      grandTotal,
      idempotencyKey: dto.idempotencyKey?.trim(),
      createdBy: scope.userId,
      notes: dto.notes?.trim(),
    });

    // 8. Update Table status if table attached
    if (tableDoc) {
      tableDoc.status = TableStatus.OCCUPIED;
      tableDoc.currentOrderId = order._id;
      await tableDoc.save();

      // Emit table status changed
      emitToBranchRoom(
        scope.businessId,
        scope.activeBranchId,
        'floor',
        SocketEvents.TABLE_STATUS_CHANGED,
        {
          id: tableDoc._id.toString(),
          number: tableDoc.number,
          status: tableDoc.status,
          currentOrderId: order._id.toString(),
        }
      );
    }

    // 9. Auto-generate station-routed KOT tickets (FR-KOT-01)
    try {
      const orderData = typeof order.toObject === 'function' ? order.toObject() : order;
      await KotService.generateKotTicketsForOrder(
        {
          ...orderData,
          tableNumber: tableDoc?.number,
        },
        scope
      );
    } catch (kotErr) {
      console.error('Failed to generate KOT ticket:', kotErr);
    }

    const formatted = this.formatOrder(order);

    // 9. EMIT SECOND (Rule #6)
    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'kitchen',
      SocketEvents.ORDER_CREATED,
      formatted
    );

    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'waiters',
      SocketEvents.ORDER_CREATED,
      formatted
    );

    return formatted;
  }

  /**
   * List orders with indexed filters & pagination (FR-ORD-05)
   */
  public static async listOrders(scope: AuthScope, query: ListOrdersQuery) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const filter: any = {
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    };

    if (query.status) {
      filter.status = query.status;
    }

    if (query.orderType) {
      filter.orderType = query.orderType;
    }

    if (query.tableId) {
      filter.tableId = query.tableId;
    }

    if (query.search) {
      filter.orderNumber = { $regex: query.search.trim(), $options: 'i' };
    }

    const [orders, total] = await Promise.all([
      OrderModel.find(filter)
        .populate('tableId', 'number floor')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      OrderModel.countDocuments(filter),
    ]);

    return {
      orders: orders.map((o) => this.formatOrder(o)),
      meta: {
        page,
        limit,
        total,
      },
    };
  }

  /**
   * Get single order by ID
   */
  public static async getOrderById(id: string, scope: AuthScope) {
    const order = await OrderModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    }).populate('tableId', 'number floor');

    if (!order) {
      throw new AppError('Order not found in active branch', 404, 'ORDER_NOT_FOUND');
    }

    return this.formatOrder(order);
  }

  /**
   * State Machine Validated Order Status Update (Rule #11, Rule #6)
   */
  public static async updateOrderStatus(
    id: string,
    newStatus: OrderStatus,
    reason: string | undefined,
    scope: AuthScope
  ) {
    const order = await OrderModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!order) {
      throw new AppError('Order not found in active branch', 404, 'ORDER_NOT_FOUND');
    }

    if (order.status === newStatus) {
      return this.formatOrder(order);
    }

    // State machine check
    const allowed = VALID_ORDER_TRANSITIONS[order.status as OrderStatus] || [];
    if (!allowed.includes(newStatus)) {
      throw new AppError(
        `Invalid order status transition from '${order.status}' to '${newStatus}'`,
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }

    if (newStatus === OrderStatus.CANCELLED && (!reason || reason.trim().length < 3)) {
      throw new AppError('Cancellation reason required to cancel order', 400, 'REASON_REQUIRED');
    }

    // 1. PERSIST FIRST
    order.status = newStatus;
    if (reason) {
      order.notes = order.notes ? `${order.notes} | Cancel reason: ${reason}` : `Cancel reason: ${reason}`;
    }
    await order.save();

    // If order closed or cancelled and table attached, free the table if this was its current order
    if ((newStatus === OrderStatus.CLOSED || newStatus === OrderStatus.CANCELLED) && order.tableId) {
      const table = await TableModel.findOne({
        _id: order.tableId,
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        currentOrderId: order._id,
      });

      if (table) {
        table.status = TableStatus.FREE;
        table.currentOrderId = undefined;
        await table.save();

        emitToBranchRoom(
          scope.businessId,
          scope.activeBranchId,
          'floor',
          SocketEvents.TABLE_STATUS_CHANGED,
          {
            id: table._id.toString(),
            number: table.number,
            status: table.status,
          }
        );
      }
    }

    const formatted = this.formatOrder(order);

    // 2. EMIT SECOND
    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'kitchen',
      SocketEvents.ORDER_UPDATED,
      formatted
    );

    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'waiters',
      SocketEvents.ORDER_UPDATED,
      formatted
    );

    return formatted;
  }

  private static formatOrder(order: any) {
    return {
      id: order._id.toString(),
      orderNumber: order.orderNumber,
      orderType: order.orderType,
      status: order.status,
      tableId: order.tableId?._id ? order.tableId._id.toString() : order.tableId?.toString(),
      tableName: order.tableId?.number,
      tableFloor: order.tableId?.floor,
      items: order.items.map((i: any) => ({
        id: i._id?.toString(),
        menuItemId: i.menuItemId.toString(),
        name: i.nameSnapshot,
        priceInPaise: i.priceSnapshot,
        taxRatePercent: i.taxRateSnapshot,
        quantity: i.quantity,
        modifiers: i.modifiers || [],
        notes: i.notes,
        kitchenStatus: i.kitchenStatus,
      })),
      subtotal: order.subtotal,
      taxTotal: order.taxTotal,
      serviceCharge: order.serviceCharge,
      discountTotal: order.discountTotal,
      grandTotal: order.grandTotal,
      idempotencyKey: order.idempotencyKey,
      notes: order.notes,
      createdBy: order.createdBy?.toString(),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }
}
