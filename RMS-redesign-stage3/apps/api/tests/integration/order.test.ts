import { describe, it, expect, vi, beforeEach, afterAll, beforeAll } from 'vitest';
import request from 'supertest';
import http from 'http';
import { io as Client, Socket as ClientSocket } from 'socket.io-client';
import { createApp } from '../../src/app';
import { OrderModel } from '../../src/models/Order.model';
import { KotTicketModel } from '../../src/models/KotTicket.model';
import { MenuItemModel } from '../../src/models/MenuItem.model';
import { BusinessModel } from '../../src/models/Business.model';
import { BranchModel } from '../../src/models/Branch.model';
import { UserModel } from '../../src/models/User.model';
import { MembershipModel } from '../../src/models/Membership.model';
import { SystemRoles, OrderStatus, SocketEvents } from '@rms/constants';
import { generateAccessToken } from '../../src/utils/token';
import { initSocketServer } from '../../src/realtime/socket';

describe('Order & POS Integration Tests (Sunday 8)', () => {
  const app = createApp();
  let server: http.Server;
  let serverPort: number;

  const businessAId = '507f1f77bcf86cd799439001';
  const userAId = '507f1f77bcf86cd799439002';
  const branchAId = '507f1f77bcf86cd799439003';
  const menuItem1Id = '507f1f77bcf86cd799439020';
  const menuItem2Id = '507f1f77bcf86cd799439021';
  const order1Id = '507f1f77bcf86cd799439030';

  const businessBId = '607f1f77bcf86cd799439001';
  const branchBId = '607f1f77bcf86cd799439003';
  const orderBId = '607f1f77bcf86cd799439035';

  const ownerToken = generateAccessToken({
    userId: userAId,
    businessId: businessAId,
    activeBranchId: branchAId,
    role: SystemRoles.OWNER,
  });

  const mockUser = {
    _id: userAId,
    email: 'owner@restaurant.com',
    name: 'Owner',
    isActive: true,
  };

  const mockMembership = {
    _id: '507f1f77bcf86cd799439006',
    userId: userAId,
    businessId: businessAId,
    role: SystemRoles.OWNER,
    assignedBranchIds: [branchAId],
    status: 'active',
  };

  const mockBusiness = {
    _id: businessAId,
    name: 'Spice Garden',
    currency: 'INR',
    taxSettings: {
      taxRatePercent: 5,
      serviceChargePercent: 0,
    },
  };

  const mockBranch = {
    _id: branchAId,
    businessId: businessAId,
    name: 'Main Branch',
    code: 'MUM',
  };

  const mockMenuItemAvailable = {
    _id: menuItem1Id,
    businessId: businessAId,
    name: 'Paneer Butter Masala',
    priceInPaise: 38000,
    isAvailable: true,
  };

  const mockMenuItemUnavailable = {
    _id: menuItem2Id,
    businessId: businessAId,
    name: 'Out of Stock Special',
    priceInPaise: 50000,
    isAvailable: false,
  };

  beforeAll(async () => {
    server = http.createServer(app);
    initSocketServer(server);
    await new Promise<void>((resolve) => {
      server.listen(0, () => {
        const addr = server.address();
        if (typeof addr === 'object' && addr) {
          serverPort = addr.port;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(KotTicketModel, 'create').mockResolvedValue({} as any);
    vi.spyOn(KotTicketModel, 'find').mockResolvedValue([]);
  });

  it('POST /api/v1/orders calculates prices server-side in integer paise', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);

    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
    vi.spyOn(OrderModel, 'findOne').mockResolvedValue(null);
    vi.spyOn(MenuItemModel, 'find').mockResolvedValue([mockMenuItemAvailable] as any);
    vi.spyOn(BusinessModel, 'findById').mockResolvedValue(mockBusiness as any);
    vi.spyOn(BranchModel, 'findById').mockResolvedValue(mockBranch as any);

    let createdOrderPayload: any = null;
    vi.spyOn(OrderModel, 'create').mockImplementation(async (data: any) => {
      createdOrderPayload = data;
      return {
        _id: order1Id,
        ...data,
      } as any;
    });

    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        orderType: 'takeaway',
        items: [
          {
            menuItemId: menuItem1Id,
            quantity: 2,
            notes: 'Spicy',
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);

    // 2 x 38000 = 76000
    expect(res.body.data.subtotal).toBe(76000);
    // 5% GST = 3800
    expect(res.body.data.taxTotal).toBe(3800);
    // 76000 + 3800 = 79800 paise (₹798.00)
    expect(res.body.data.grandTotal).toBe(79800);
    expect(res.body.data.items[0].name).toBe('Paneer Butter Masala');
    expect(res.body.data.items[0].priceInPaise).toBe(38000);
    expect(createdOrderPayload.subtotal).toBe(76000);
  });

  it('POST /api/v1/orders rejects order if any item is marked unavailable (FR-MENU-03)', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);

    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
    vi.spyOn(OrderModel, 'findOne').mockResolvedValue(null);
    vi.spyOn(MenuItemModel, 'find').mockResolvedValue([mockMenuItemUnavailable] as any);
    vi.spyOn(BusinessModel, 'findById').mockResolvedValue(mockBusiness as any);
    vi.spyOn(BranchModel, 'findById').mockResolvedValue(mockBranch as any);

    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        orderType: 'takeaway',
        items: [
          {
            menuItemId: menuItem2Id,
            quantity: 1,
          },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ITEM_UNAVAILABLE');
  });

  it('POST /api/v1/orders deduplicates requests using idempotencyKey (Rule #10)', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);

    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);

    const existingOrder = {
      _id: order1Id,
      businessId: businessAId,
      branchId: branchAId,
      orderNumber: 'ORD-MUM-839101',
      orderType: 'takeaway',
      status: OrderStatus.PLACED,
      items: [
        {
          _id: '507f1f77bcf86cd799439099',
          menuItemId: menuItem1Id,
          nameSnapshot: 'Paneer Butter Masala',
          priceSnapshot: 38000,
          quantity: 2,
          modifiers: [],
          kitchenStatus: 'new',
        },
      ],
      subtotal: 76000,
      taxTotal: 3800,
      serviceCharge: 0,
      discountTotal: 0,
      grandTotal: 79800,
      idempotencyKey: 'test-idemp-key-1',
    };

    vi.spyOn(OrderModel, 'findOne').mockResolvedValue(existingOrder as any);

    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        orderType: 'takeaway',
        items: [{ menuItemId: menuItem1Id, quantity: 2 }],
        idempotencyKey: 'test-idemp-key-1',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.orderNumber).toBe('ORD-MUM-839101');
    expect(res.body.data.idempotencyKey).toBe('test-idemp-key-1');
  });

  it('GET /api/v1/orders rejects cross-tenant access to another business order', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);

    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);

    // Order belongs to Business B, query scoped to Business A returns null
    vi.spyOn(OrderModel, 'findOne').mockReturnValue({
      populate: vi.fn().mockResolvedValue(null),
    } as any);

    const res = await request(app)
      .get(`/api/v1/orders/${orderBId}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ORDER_NOT_FOUND');
  });

  it('PATCH /api/v1/orders/:id/status validates state transitions (Rule #11)', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);

    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);

    const mockOrderInstance = {
      _id: order1Id,
      businessId: businessAId,
      branchId: branchAId,
      orderNumber: 'ORD-MUM-839101',
      status: OrderStatus.PLACED,
      items: [],
      subtotal: 76000,
      taxTotal: 3800,
      serviceCharge: 0,
      discountTotal: 0,
      grandTotal: 79800,
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(OrderModel, 'findOne').mockResolvedValue(mockOrderInstance as any);

    // 1. Valid Transition: PLACED -> PREPARING
    const validRes = await request(app)
      .patch(`/api/v1/orders/${order1Id}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: OrderStatus.PREPARING,
      });

    expect(validRes.status).toBe(200);
    expect(validRes.body.data.status).toBe(OrderStatus.PREPARING);

    // 2. Invalid Transition: PLACED -> CLOSED directly
    mockOrderInstance.status = OrderStatus.PLACED;
    const invalidRes = await request(app)
      .patch(`/api/v1/orders/${order1Id}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: OrderStatus.CLOSED,
      });

    expect(invalidRes.status).toBe(409);
    expect(invalidRes.body.error.code).toBe('INVALID_STATUS_TRANSITION');
  });

  it('emits order.created to branch kitchen room when order is placed (Rule #6)', async () => {
    const clientSocket: ClientSocket = Client(`http://localhost:${serverPort}`, {
      auth: { token: ownerToken },
      transports: ['websocket'],
      reconnection: false,
    });

    await new Promise<void>((resolve) => {
      clientSocket.on('connect', () => resolve());
    });

    const kitchenRoom = `business:${businessAId}:branch:${branchAId}:kitchen`;
    await new Promise<{ success: boolean }>((resolve) => {
      clientSocket.emit('join_room', kitchenRoom, (res: any) => resolve(res));
    });

    const eventPromise = new Promise<any>((resolve) => {
      clientSocket.on(SocketEvents.ORDER_CREATED, (data) => resolve(data));
    });

    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);

    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
    vi.spyOn(OrderModel, 'findOne').mockResolvedValue(null);
    vi.spyOn(MenuItemModel, 'find').mockResolvedValue([mockMenuItemAvailable] as any);
    vi.spyOn(BusinessModel, 'findById').mockResolvedValue(mockBusiness as any);
    vi.spyOn(BranchModel, 'findById').mockResolvedValue(mockBranch as any);
    vi.spyOn(OrderModel, 'create').mockResolvedValue({
      _id: order1Id,
      businessId: businessAId,
      branchId: branchAId,
      orderNumber: 'ORD-MUM-999999',
      orderType: 'takeaway',
      status: OrderStatus.PLACED,
      items: [
        {
          _id: '507f1f77bcf86cd799439099',
          menuItemId: menuItem1Id,
          nameSnapshot: 'Paneer Butter Masala',
          priceSnapshot: 38000,
          quantity: 1,
          modifiers: [],
          kitchenStatus: 'new',
        },
      ],
      subtotal: 38000,
      taxTotal: 1900,
      serviceCharge: 0,
      discountTotal: 0,
      grandTotal: 39900,
    } as any);

    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        orderType: 'takeaway',
        items: [{ menuItemId: menuItem1Id, quantity: 1 }],
      });

    expect(res.status).toBe(201);

    const emittedOrder = await eventPromise;
    expect(emittedOrder).toBeDefined();
    expect(emittedOrder.orderNumber).toBe('ORD-MUM-999999');
    expect(emittedOrder.grandTotal).toBe(39900);

    clientSocket.disconnect();
  });
});
