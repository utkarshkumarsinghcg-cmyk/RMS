import { describe, it, expect, vi, beforeEach, afterAll, beforeAll } from 'vitest';
import request from 'supertest';
import http from 'http';
import { io as Client, Socket as ClientSocket } from 'socket.io-client';
import { createApp } from '../../src/app';
import { TableModel } from '../../src/models/Table.model';
import { UserModel } from '../../src/models/User.model';
import { MembershipModel } from '../../src/models/Membership.model';
import { SystemRoles, TableStatus, SocketEvents } from '@rms/constants';
import { generateAccessToken } from '../../src/utils/token';
import { initSocketServer } from '../../src/realtime/socket';

describe('Table & Floor Management Integration Tests (Sunday 7)', () => {
  const app = createApp();
  let server: http.Server;
  let serverPort: number;

  const businessAId = '507f1f77bcf86cd799439001';
  const userAId = '507f1f77bcf86cd799439002';
  const branchAId = '507f1f77bcf86cd799439003';
  const table1Id = '507f1f77bcf86cd799439010';

  const businessBId = '607f1f77bcf86cd799439001';
  const branchBId = '607f1f77bcf86cd799439003';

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

  const mockTable = {
    _id: table1Id,
    businessId: businessAId,
    branchId: branchAId,
    number: 'T-01',
    capacity: 4,
    floor: 'Main Floor',
    status: TableStatus.FREE,
    save: vi.fn().mockResolvedValue(true),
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

  it('POST /api/v1/tables creates a new table for the branch', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);

    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
    vi.spyOn(TableModel, 'findOne').mockResolvedValue(null);
    vi.spyOn(TableModel, 'create').mockResolvedValue({
      _id: table1Id,
      businessId: businessAId,
      branchId: branchAId,
      number: 'T-01',
      capacity: 4,
      floor: 'Main Floor',
      status: TableStatus.FREE,
    } as any);

    const res = await request(app)
      .post('/api/v1/tables')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        number: 'T-01',
        capacity: 4,
        floor: 'Main Floor',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.number).toBe('T-01');
    expect(res.body.data.capacity).toBe(4);
    expect(res.body.data.status).toBe(TableStatus.FREE);
  });

  it('POST /api/v1/tables rejects duplicate table numbers in same branch with 409', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);

    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
    vi.spyOn(TableModel, 'findOne').mockResolvedValue(mockTable as any);

    const res = await request(app)
      .post('/api/v1/tables')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        number: 'T-01',
        capacity: 4,
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('TABLE_NUMBER_EXISTS');
  });

  it('GET /api/v1/tables lists tables scoped to active branch', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);

    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
    vi.spyOn(TableModel, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue([mockTable]),
    } as any);

    const res = await request(app)
      .get('/api/v1/tables')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data[0].number).toBe('T-01');
  });

  it('PATCH /api/v1/tables/:id/status successfully transitions FREE -> OCCUPIED', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);

    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
    const tableInstance = {
      ...mockTable,
      status: TableStatus.FREE,
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(TableModel, 'findOne').mockResolvedValue(tableInstance as any);

    const res = await request(app)
      .patch(`/api/v1/tables/${table1Id}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: TableStatus.OCCUPIED,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe(TableStatus.OCCUPIED);
    expect(tableInstance.status).toBe(TableStatus.OCCUPIED);
    expect(tableInstance.save).toHaveBeenCalled();
  });

  it('PATCH /api/v1/tables/:id/status rejects invalid transition FREE -> BILL_REQUESTED with 409', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);

    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
    const tableInstance = {
      ...mockTable,
      status: TableStatus.FREE,
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(TableModel, 'findOne').mockResolvedValue(tableInstance as any);

    const res = await request(app)
      .patch(`/api/v1/tables/${table1Id}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: TableStatus.BILL_REQUESTED,
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
  });

  describe('Socket.IO Floor & Multi-Tenant Room Isolation', () => {
    let clientSocket: ClientSocket;

    afterEach(() => {
      if (clientSocket && clientSocket.connected) {
        clientSocket.disconnect();
      }
    });

    it('rejects socket connection without auth token', async () => {
      const unauthClient = Client(`http://localhost:${serverPort}`, {
        transports: ['websocket'],
        reconnection: false,
      });

      const errMessage = await new Promise<string>((resolve) => {
        unauthClient.on('connect_error', (err) => {
          resolve(err.message);
        });
      });

      expect(errMessage).toContain('Authentication token required');
      unauthClient.disconnect();
    });

    it('connects authenticated socket and joins authorized branch room', async () => {
      clientSocket = Client(`http://localhost:${serverPort}`, {
        auth: { token: ownerToken },
        transports: ['websocket'],
        reconnection: false,
      });

      await new Promise<void>((resolve, reject) => {
        clientSocket.on('connect', () => resolve());
        clientSocket.on('connect_error', (err) => reject(err));
      });

      expect(clientSocket.connected).toBe(true);

      const targetRoom = `business:${businessAId}:branch:${branchAId}:floor`;
      const joinAck = await new Promise<{ success: boolean; error?: string }>((resolve) => {
        clientSocket.emit('join_room', targetRoom, (res: any) => resolve(res));
      });

      expect(joinAck.success).toBe(true);
    });

    it('denies cross-tenant room join attempt to another business room', async () => {
      clientSocket = Client(`http://localhost:${serverPort}`, {
        auth: { token: ownerToken }, // owner belongs to businessAId
        transports: ['websocket'],
        reconnection: false,
      });

      await new Promise<void>((resolve, reject) => {
        clientSocket.on('connect', () => resolve());
        clientSocket.on('connect_error', (err) => reject(err));
      });

      // Attempt to join Business B's floor room
      const crossTenantRoom = `business:${businessBId}:branch:${branchBId}:floor`;
      const joinAck = await new Promise<{ success: boolean; error?: string }>((resolve) => {
        clientSocket.emit('join_room', crossTenantRoom, (res: any) => resolve(res));
      });

      expect(joinAck.success).toBe(false);
      expect(joinAck.error).toContain('Unauthorized: Cannot join room of another business');
    });

    it('persists table status change and emits event to authorized socket room', async () => {
      clientSocket = Client(`http://localhost:${serverPort}`, {
        auth: { token: ownerToken },
        transports: ['websocket'],
        reconnection: false,
      });

      await new Promise<void>((resolve) => {
        clientSocket.on('connect', () => resolve());
      });

      const targetRoom = `business:${businessAId}:branch:${branchAId}:floor`;
      await new Promise<{ success: boolean }>((resolve) => {
        clientSocket.emit('join_room', targetRoom, (res: any) => resolve(res));
      });

      // Prepare listener for TABLE_STATUS_CHANGED event
      const eventPromise = new Promise<any>((resolve) => {
        clientSocket.on(SocketEvents.TABLE_STATUS_CHANGED, (data) => {
          resolve(data);
        });
      });

      // Mock table update in controller/service
      vi.spyOn(UserModel, 'findById').mockReturnValue({
        ...mockUser,
        select: vi.fn().mockResolvedValue(mockUser),
      } as any);

      vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
      const tableInstance = {
        ...mockTable,
        status: TableStatus.OCCUPIED,
        save: vi.fn().mockResolvedValue(true),
      };
      vi.spyOn(TableModel, 'findOne').mockResolvedValue(tableInstance as any);

      const res = await request(app)
        .patch(`/api/v1/tables/${table1Id}/status`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          status: TableStatus.BILL_REQUESTED,
        });

      expect(res.status).toBe(200);

      const emittedData = await eventPromise;
      expect(emittedData).toBeDefined();
      expect(emittedData.number).toBe('T-01');
      expect(emittedData.status).toBe(TableStatus.BILL_REQUESTED);
    });
  });
});
