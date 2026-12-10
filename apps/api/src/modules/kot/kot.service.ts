import crypto from 'crypto';
import { KotTicketModel, IKotTicket } from '../../models/KotTicket.model';
import { OrderModel } from '../../models/Order.model';
import { MenuItemModel } from '../../models/MenuItem.model';
import { BranchModel } from '../../models/Branch.model';
import { AuthScope } from '@rms/types';
import { KotStatus, OrderStatus, SocketEvents } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { emitToBranchRoom } from '../../realtime/socket';
import { executeBoundedList } from '../../utils/pagination';

export interface ListKotQuery {
  station?: string;
  status?: KotStatus;
  orderId?: string;
  page?: number;
  limit?: number;
}

// State Machine for Kitchen Ticket Lifecycle (Sunday 11, Rule #11, FR-KDS-02, FR-KDS-03)
const VALID_KOT_TRANSITIONS: Record<KotStatus, KotStatus[]> = {
  [KotStatus.NEW]: [KotStatus.ACCEPTED, KotStatus.PREPARING],
  [KotStatus.ACCEPTED]: [KotStatus.PREPARING],
  [KotStatus.PREPARING]: [KotStatus.READY],
  [KotStatus.READY]: [KotStatus.SERVED],
  [KotStatus.SERVED]: [KotStatus.READY], // Chef recall capability (FR-KDS-03)
  [KotStatus.CANCELLED]: [],
};

export class KotService {
  /**
   * Automatic KOT Generation for Placed Order (FR-KOT-01)
   * Splits items into station-routed tickets (e.g. 'kitchen', 'bar', 'grill')
   * Persists first, then emits Socket.IO event to kitchen room (Rule #6)
   */
  public static async generateKotTicketsForOrder(
    order: any,
    scope: AuthScope
  ): Promise<IKotTicket[]> {
    const branch = await BranchModel.findById(scope.activeBranchId);
    const branchCode = branch?.code || 'BR';

    // Fetch MenuItem station mappings for items in this order
    const menuItemIds = order.items.map((i: any) => i.menuItemId);
    const menuItems = await MenuItemModel.find({
      _id: { $in: menuItemIds },
      businessId: scope.businessId,
    });

    const stationMap = new Map<string, string>();
    menuItems.forEach((m) => stationMap.set(m._id.toString(), m.station || 'kitchen'));

    // Group items by station
    const itemsByStation = new Map<string, any[]>();
    for (const item of order.items) {
      const station = stationMap.get(item.menuItemId.toString()) || 'kitchen';
      if (!itemsByStation.has(station)) {
        itemsByStation.set(station, []);
      }
      itemsByStation.get(station)!.push(item);
    }

    const createdTickets: IKotTicket[] = [];
    const baseSeq = Date.now().toString().slice(-4);
    const batchEntropy = crypto.randomBytes(2).toString('hex').toUpperCase();
    let index = 1;

    for (const [station, items] of itemsByStation.entries()) {
      const ticketNumber = `KOT-${branchCode}-${baseSeq}${batchEntropy}${index++}`;

      // 1. PERSIST FIRST (Rule #6)
      const ticket = await KotTicketModel.create({
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        orderId: order._id || order.id,
        ticketNumber,
        station,
        tableNumber: order.tableName || order.tableNumber,
        orderType: order.orderType,
        items: items.map((i) => ({
          menuItemId: i.menuItemId,
          nameSnapshot: i.nameSnapshot || i.name,
          quantity: i.quantity,
          modifiers: i.modifiers || [],
          notes: i.notes,
          kitchenStatus: KotStatus.NEW,
        })),
        status: KotStatus.NEW,
      });

      createdTickets.push(ticket);

      const formatted = this.formatTicket(ticket);

      // 2. EMIT SECOND to kitchen room
      emitToBranchRoom(
        scope.businessId,
        scope.activeBranchId,
        'kitchen',
        SocketEvents.KITCHEN_TICKET_CREATED,
        formatted
      );
    }

    return createdTickets;
  }

  /**
   * List KOT Tickets for KDS (FR-KDS-01)
   */
  public static async listTickets(scope: AuthScope, query: ListKotQuery) {
    const filter: any = {
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    };

    if (query.station && query.station !== 'all') {
      filter.station = query.station;
    }

    if (query.status) {
      filter.status = query.status;
    } else {
      // Default: Active tickets only (hide completed/served unless explicitly requested)
      filter.status = { $in: [KotStatus.NEW, KotStatus.ACCEPTED, KotStatus.PREPARING, KotStatus.READY] };
    }

    if (query.orderId) {
      filter.orderId = query.orderId;
    }

    const cursor = KotTicketModel.find(filter).sort({ createdAt: 1 });
    const { docs: tickets, meta } = await executeBoundedList(cursor, KotTicketModel, filter, {
      page: query.page,
      limit: query.limit,
      defaultLimit: 100,
    });
    return { items: tickets.map((t) => this.formatTicket(t)), meta };
  }

  /**
   * Get single ticket
   */
  public static async getTicketById(id: string, scope: AuthScope) {
    const ticket = await KotTicketModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!ticket) {
      throw new AppError('KOT ticket not found', 404, 'TICKET_NOT_FOUND');
    }

    return this.formatTicket(ticket);
  }

  /**
   * Chef Status Action: Accept -> Preparing -> Ready (FR-KDS-02, Rule #6, Rule #11)
   */
  public static async updateTicketStatus(
    id: string,
    newStatus: KotStatus,
    scope: AuthScope
  ) {
    const ticket = await KotTicketModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!ticket) {
      throw new AppError('KOT ticket not found', 404, 'TICKET_NOT_FOUND');
    }

    if (ticket.status === newStatus) {
      return this.formatTicket(ticket);
    }

    // State machine check
    const allowed = VALID_KOT_TRANSITIONS[ticket.status as KotStatus] || [];
    if (!allowed.includes(newStatus)) {
      throw new AppError(
        `Invalid kitchen status transition from '${ticket.status}' to '${newStatus}'`,
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }

    // 1. PERSIST FIRST
    ticket.status = newStatus;
    ticket.items.forEach((item: any) => {
      item.kitchenStatus = newStatus;
    });
    await ticket.save();

    // Check parent order coordination (Sunday 11)
    const allOrderTickets = await KotTicketModel.find({
      orderId: ticket.orderId,
      businessId: scope.businessId,
    });

    const allServed = allOrderTickets.length > 0 && allOrderTickets.every((t) => t.status === KotStatus.SERVED);
    const allReadyOrServed = allOrderTickets.length > 0 && allOrderTickets.every(
      (t) => t.status === KotStatus.READY || t.status === KotStatus.SERVED
    );

    if (allServed) {
      const order = await OrderModel.findOne({
        _id: ticket.orderId,
        businessId: scope.businessId,
      });

      if (order && order.status !== OrderStatus.SERVED && order.status !== OrderStatus.CLOSED) {
        order.status = OrderStatus.SERVED;
        await order.save();

        emitToBranchRoom(
          scope.businessId,
          scope.activeBranchId,
          'waiters',
          SocketEvents.ORDER_UPDATED,
          {
            id: order._id.toString(),
            orderNumber: order.orderNumber,
            status: order.status,
          }
        );
      }
    } else if (allReadyOrServed) {
      const order = await OrderModel.findOne({
        _id: ticket.orderId,
        businessId: scope.businessId,
      });

      if (order && order.status !== OrderStatus.READY && order.status !== OrderStatus.SERVED && order.status !== OrderStatus.CLOSED) {
        order.status = OrderStatus.READY;
        await order.save();

        emitToBranchRoom(
          scope.businessId,
          scope.activeBranchId,
          'waiters',
          SocketEvents.ORDER_UPDATED,
          {
            id: order._id.toString(),
            orderNumber: order.orderNumber,
            status: order.status,
          }
        );
      }
    } else if (newStatus === KotStatus.PREPARING) {
      // If any ticket starts preparing, advance parent order to PREPARING if currently PLACED
      const order = await OrderModel.findOne({
        _id: ticket.orderId,
        businessId: scope.businessId,
        status: OrderStatus.PLACED,
      });

      if (order) {
        order.status = OrderStatus.PREPARING;
        await order.save();

        emitToBranchRoom(
          scope.businessId,
          scope.activeBranchId,
          'waiters',
          SocketEvents.ORDER_UPDATED,
          {
            id: order._id.toString(),
            orderNumber: order.orderNumber,
            status: order.status,
          }
        );
      }
    }

    const formatted = this.formatTicket(ticket);

    // 2. EMIT SECOND
    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'kitchen',
      SocketEvents.KITCHEN_TICKET_STATUS_CHANGED,
      formatted
    );

    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'waiters',
      SocketEvents.KITCHEN_TICKET_STATUS_CHANGED,
      formatted
    );

    return formatted;
  }

  private static formatTicket(ticket: any) {
    return {
      id: ticket._id?.toString() || ticket.id?.toString() || '',
      orderId: ticket.orderId?.toString() || '',
      ticketNumber: ticket.ticketNumber,
      station: ticket.station,
      tableNumber: ticket.tableNumber,
      orderType: ticket.orderType,
      items: (ticket.items || []).map((i: any) => ({
        menuItemId: i.menuItemId?.toString() || '',
        name: i.nameSnapshot || i.name,
        quantity: i.quantity,
        modifiers: i.modifiers || [],
        notes: i.notes,
        kitchenStatus: i.kitchenStatus,
      })),
      status: ticket.status,
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,
    };
  }
}
