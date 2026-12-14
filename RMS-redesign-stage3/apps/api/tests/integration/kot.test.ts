import { describe, it, expect, vi, beforeEach, afterAll, beforeAll } from 'vitest';
import request from 'supertest';
import http from 'http';
import { io as Client, Socket as ClientSocket } from 'socket.io-client';
import { createApp } from '../../src/app';
import { ModifierGroupModel } from '../../src/models/ModifierGroup.model';
import { KotTicketModel } from '../../src/models/KotTicket.model';
import { OrderModel } from '../../src/models/Order.model';
import { MenuItemModel } from '../../src/models/MenuItem.model';
import { BusinessModel } from '../../src/models/Business.model';
import { BranchModel } from '../../src/models/Branch.model';
import { UserModel } from '../../src/models/User.model';
import { MembershipModel } from '../../src/models/Membership.model';
import { SystemRoles, KotStatus, OrderStatus, SocketEvents } from '@rms/constants';
import { generateAccessToken } from '../../src/utils/token';
import { initSocketServer } from '../../src/realtime/socket';

describe('Modifier Groups & KOT Ticket Generation Integration Tests (Sunday 9)', () => {
  const app = createApp();
  let server: http.Server;
  let serverPort: number;

  const businessAId = '507f1f77bcf86cd799439001';
  const userAId = '507f1f77bcf86cd799439002';
  const branchAId = '507f1f77bcf86cd799439003';
  const modifierGroup1Id = '507f1f77bcf86cd799439040';
  const order1Id = '507f1f77bcf86cd799439045';
  const kotTicket1Id = '507f1f77bcf86cd799439050';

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

  const mockModifierGroup = {
    _id: modifierGroup1Id,
    businessId: businessAId,
    branchId: branchAId,
    name: 'Spice Level',
    selectionType: 'single',
    minSelections: 1,
    maxSelections: 1,
    options: [
      { name: 'Mild', priceInPaise: 0, isAvailable: true },
      { name: 'Medium', priceInPaise: 0, isAvailable: true },
      { name: 'Hot', priceInPaise: 0, isAvailable: true },
    ],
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
  });

  describe('Modifier Groups CRUD (FR-MENU-02)', () => {
    it('POST /api/v1/modifiers creates a modifier group with integer paise pricing', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
      vi.spyOn(ModifierGroupModel, 'findOne').mockResolvedValue(null);
      vi.spyOn(ModifierGroupModel, 'create').mockResolvedValue(mockModifierGroup as any);

      const res = await request(app)
        .post('/api/v1/modifiers')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Spice Level',
          selectionType: 'single',
          minSelections: 1,
          maxSelections: 1,
          options: [
            { name: 'Mild', priceInPaise: 0 },
            { name: 'Medium', priceInPaise: 0 },
            { name: 'Hot', priceInPaise: 0 },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Spice Level');
      expect(res.body.data.options.length).toBe(3);
    });

    it('POST /api/v1/modifiers rejects invalid selection range where min > max', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
      vi.spyOn(ModifierGroupModel, 'findOne').mockResolvedValue(null);

      const res = await request(app)
        .post('/api/v1/modifiers')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Invalid Group',
          selectionType: 'multiple',
          minSelections: 3,
          maxSelections: 1,
          options: [{ name: 'Option A', priceInPaise: 0 }],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_SELECTION_RANGE');
    });

    it('GET /api/v1/modifiers returns list of modifier groups', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
      vi.spyOn(ModifierGroupModel, 'find').mockReturnValue({
        sort: vi.fn().mockResolvedValue([mockModifierGroup]),
      } as any);

      const res = await request(app)
        .get('/api/v1/modifiers')
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data[0].name).toBe('Spice Level');
    });
  });

  describe('Automatic Station-Routed KOT Ticket Generation (FR-KOT-01)', () => {
    it('creates station-routed KOT tickets when an order is created', async () => {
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

      // Prepare listener for KITCHEN_TICKET_CREATED
      const kotEventPromise = new Promise<any>((resolve) => {
        clientSocket.on(SocketEvents.KITCHEN_TICKET_CREATED, (ticket) => resolve(ticket));
      });

      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
      vi.spyOn(OrderModel, 'findOne').mockResolvedValue(null);

      // Dish belongs to station "kitchen"
      const menuItemKitchen = {
        _id: '507f1f77bcf86cd799439060',
        businessId: businessAId,
        name: 'Butter Chicken',
        priceInPaise: 42000,
        isAvailable: true,
        station: 'kitchen',
      };

      vi.spyOn(MenuItemModel, 'find').mockReturnValue({
        select: vi.fn().mockResolvedValue([menuItemKitchen]),
      } as any);
      // For the first find in OrderService
      vi.spyOn(MenuItemModel, 'find').mockImplementation(((query: any) => {
        if (query && query._id) {
          return {
            select: vi.fn().mockResolvedValue([menuItemKitchen]),
            then: (resolve: any) => resolve([menuItemKitchen]),
          };
        }
        return [menuItemKitchen];
      }) as any);

      vi.spyOn(BusinessModel, 'findById').mockResolvedValue({
        _id: businessAId,
        taxSettings: { taxRatePercent: 5, serviceChargePercent: 0 },
      } as any);

      vi.spyOn(BranchModel, 'findById').mockResolvedValue({
        _id: branchAId,
        code: 'MUM',
      } as any);

      const createdOrderDoc = {
        _id: order1Id,
        businessId: businessAId,
        branchId: branchAId,
        orderNumber: 'ORD-MUM-888888',
        orderType: 'takeaway',
        status: OrderStatus.PLACED,
        items: [
          {
            _id: '507f1f77bcf86cd799439061',
            menuItemId: menuItemKitchen._id,
            nameSnapshot: 'Butter Chicken',
            priceSnapshot: 42000,
            taxRateSnapshot: 5,
            quantity: 1,
            modifiers: [],
            kitchenStatus: 'new',
          },
        ],
        subtotal: 42000,
        taxTotal: 2100,
        serviceCharge: 0,
        discountTotal: 0,
        grandTotal: 44100,
        toObject: () => ({
          _id: order1Id,
          businessId: businessAId,
          branchId: branchAId,
          orderNumber: 'ORD-MUM-888888',
          orderType: 'takeaway',
          status: OrderStatus.PLACED,
          items: [
            {
              menuItemId: menuItemKitchen._id,
              nameSnapshot: 'Butter Chicken',
              quantity: 1,
              modifiers: [],
            },
          ],
        }),
      };

      vi.spyOn(OrderModel, 'create').mockResolvedValue(createdOrderDoc as any);

      vi.spyOn(KotTicketModel, 'create').mockResolvedValue({
        _id: kotTicket1Id,
        businessId: businessAId,
        branchId: branchAId,
        orderId: order1Id,
        ticketNumber: 'KOT-MUM-8881',
        station: 'kitchen',
        orderType: 'takeaway',
        items: [
          {
            menuItemId: menuItemKitchen._id,
            nameSnapshot: 'Butter Chicken',
            quantity: 1,
            modifiers: [],
            kitchenStatus: KotStatus.NEW,
          },
        ],
        status: KotStatus.NEW,
      } as any);

      const res = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          orderType: 'takeaway',
          items: [{ menuItemId: menuItemKitchen._id, quantity: 1 }],
        });

      expect(res.status).toBe(201);

      const receivedKot = await kotEventPromise;
      expect(receivedKot).toBeDefined();
      expect(receivedKot.ticketNumber).toBe('KOT-MUM-8881');
      expect(receivedKot.station).toBe('kitchen');

      clientSocket.disconnect();
    });
  });

  describe('KOT Ticket Status Updates (FR-KDS-02)', () => {
    it('PATCH /api/v1/kitchen/tickets/:id/status transitions ticket NEW -> PREPARING and coordinates parent order', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);

      const mockTicket = {
        _id: kotTicket1Id,
        businessId: businessAId,
        branchId: branchAId,
        orderId: order1Id,
        ticketNumber: 'KOT-MUM-8881',
        station: 'kitchen',
        status: KotStatus.NEW,
        items: [
          {
            menuItemId: '507f1f77bcf86cd799439060',
            nameSnapshot: 'Butter Chicken',
            quantity: 1,
            kitchenStatus: KotStatus.NEW,
          },
        ],
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(KotTicketModel, 'findOne').mockResolvedValue(mockTicket as any);
      vi.spyOn(KotTicketModel, 'find').mockResolvedValue([mockTicket] as any);

      const mockParentOrder = {
        _id: order1Id,
        businessId: businessAId,
        orderNumber: 'ORD-MUM-888888',
        status: OrderStatus.PLACED,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(OrderModel, 'findOne').mockResolvedValue(mockParentOrder as any);

      const res = await request(app)
        .patch(`/api/v1/kitchen/tickets/${kotTicket1Id}/status`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          status: KotStatus.PREPARING,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(KotStatus.PREPARING);
      expect(mockTicket.status).toBe(KotStatus.PREPARING);
      expect(mockParentOrder.status).toBe(OrderStatus.PREPARING);
      expect(mockParentOrder.save).toHaveBeenCalled();
    });

    it('rejects invalid KOT transition NEW -> SERVED with 409 Conflict', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);

      const mockTicket = {
        _id: kotTicket1Id,
        businessId: businessAId,
        branchId: branchAId,
        orderId: order1Id,
        status: KotStatus.NEW,
        items: [],
      };

      vi.spyOn(KotTicketModel, 'findOne').mockResolvedValue(mockTicket as any);

      const res = await request(app)
        .patch(`/api/v1/kitchen/tickets/${kotTicket1Id}/status`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          status: KotStatus.SERVED,
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    });

    it('transitions ticket PREPARING -> READY and marks parent order READY when all tickets are ready', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);

      const mockTicket = {
        _id: kotTicket1Id,
        businessId: businessAId,
        branchId: branchAId,
        orderId: order1Id,
        ticketNumber: 'KOT-MUM-8881',
        station: 'kitchen',
        status: KotStatus.PREPARING,
        items: [
          {
            menuItemId: '507f1f77bcf86cd799439060',
            nameSnapshot: 'Butter Chicken',
            quantity: 1,
            kitchenStatus: KotStatus.PREPARING,
          },
        ],
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(KotTicketModel, 'findOne').mockResolvedValue(mockTicket as any);
      vi.spyOn(KotTicketModel, 'find').mockResolvedValue([
        { ...mockTicket, status: KotStatus.READY },
      ] as any);

      const mockParentOrder = {
        _id: order1Id,
        businessId: businessAId,
        orderNumber: 'ORD-MUM-888888',
        status: OrderStatus.PREPARING,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(OrderModel, 'findOne').mockResolvedValue(mockParentOrder as any);

      const res = await request(app)
        .patch(`/api/v1/kitchen/tickets/${kotTicket1Id}/status`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          status: KotStatus.READY,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(KotStatus.READY);
      expect(mockParentOrder.status).toBe(OrderStatus.READY);
      expect(mockParentOrder.save).toHaveBeenCalled();
    });

    it('allows chef recall transition SERVED -> READY (FR-KDS-03)', async () => {
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);

      const mockTicket = {
        _id: kotTicket1Id,
        businessId: businessAId,
        branchId: branchAId,
        orderId: order1Id,
        ticketNumber: 'KOT-MUM-8881',
        station: 'kitchen',
        status: KotStatus.SERVED,
        items: [
          {
            menuItemId: '507f1f77bcf86cd799439060',
            nameSnapshot: 'Butter Chicken',
            quantity: 1,
            kitchenStatus: KotStatus.SERVED,
          },
        ],
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(KotTicketModel, 'findOne').mockResolvedValue(mockTicket as any);
      vi.spyOn(KotTicketModel, 'find').mockResolvedValue([
        { ...mockTicket, status: KotStatus.READY },
      ] as any);

      const mockParentOrder = {
        _id: order1Id,
        businessId: businessAId,
        orderNumber: 'ORD-MUM-888888',
        status: OrderStatus.SERVED,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(OrderModel, 'findOne').mockResolvedValue(mockParentOrder as any);

      const res = await request(app)
        .patch(`/api/v1/kitchen/tickets/${kotTicket1Id}/status`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          status: KotStatus.READY,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(KotStatus.READY);
    });

    it('denies cross-tenant kitchen room socket join (Rule #6 & Tenant Isolation)', async () => {
      const clientSocket: ClientSocket = Client(`http://localhost:${serverPort}`, {
        auth: { token: ownerToken },
        transports: ['websocket'],
        reconnection: false,
      });

      await new Promise<void>((resolve) => {
        clientSocket.on('connect', () => resolve());
      });

      const unauthorizedRoom = 'business:607f1f77bcf86cd799439001:branch:607f1f77bcf86cd799439003:kitchen';
      const response = await new Promise<{ success: boolean; error?: string }>((resolve) => {
        clientSocket.emit('join_room', unauthorizedRoom, (res: any) => resolve(res));
      });

      expect(response.success).toBe(false);
      expect(response.error).toContain('Cannot join room of another business');

      clientSocket.disconnect();
    });
  });
});
