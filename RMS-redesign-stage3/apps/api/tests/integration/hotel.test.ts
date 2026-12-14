import { describe, it, expect, vi, beforeEach, afterAll, beforeAll } from 'vitest';
import request from 'supertest';
import http from 'http';
import { io as Client, Socket as ClientSocket } from 'socket.io-client';
import { createApp } from '../../src/app';
import { RoomTypeModel } from '../../src/models/RoomType.model';
import { RoomModel } from '../../src/models/Room.model';
import { UserModel } from '../../src/models/User.model';
import { MembershipModel } from '../../src/models/Membership.model';
import { SystemRoles, RoomStatus, SocketEvents } from '@rms/constants';
import { generateAccessToken } from '../../src/utils/token';
import { initSocketServer } from '../../src/realtime/socket';

describe('Hotel Room & Room Type Integration Tests (Sunday 18)', () => {
  const app = createApp();
  let server: http.Server;
  let serverPort: number;

  const businessAId = '507f1f77bcf86cd799439001';
  const userAId = '507f1f77bcf86cd799439002';
  const branchAId = '507f1f77bcf86cd799439003';
  const roomType1Id = '507f1f77bcf86cd799439011';
  const room1Id = '507f1f77bcf86cd799439021';

  const businessBId = '607f1f77bcf86cd799439001';
  const branchBId = '607f1f77bcf86cd799439003';

  const ownerToken = generateAccessToken({
    userId: userAId,
    businessId: businessAId,
    activeBranchId: branchAId,
    role: SystemRoles.OWNER,
  });

  const businessBToken = generateAccessToken({
    userId: '607f1f77bcf86cd799439002',
    businessId: businessBId,
    activeBranchId: branchBId,
    role: SystemRoles.OWNER,
  });

  const mockUser = {
    _id: userAId,
    email: 'owner@hotel.com',
    name: 'Hotel Owner',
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

  const mockRoomType = {
    _id: roomType1Id,
    businessId: businessAId,
    name: 'Deluxe Suite',
    code: 'DLX',
    description: 'Spacious deluxe room with balcony',
    basePriceInPaise: 450000, // ₹4,500.00
    maxAdults: 2,
    maxChildren: 1,
    amenities: ['WiFi', 'AC', 'MiniBar'],
    photos: [],
    isActive: true,
    save: vi.fn().mockResolvedValue(true),
  };

  const mockRoom = {
    _id: room1Id,
    businessId: businessAId,
    branchId: branchAId,
    roomNumber: '101',
    floor: '1st Floor',
    roomTypeId: mockRoomType,
    status: RoomStatus.AVAILABLE,
    isActive: true,
    save: vi.fn().mockResolvedValue(true),
    populate: vi.fn().mockReturnThis(),
  };

  beforeAll(async () => {
    server = http.createServer(app);
    initSocketServer(server);
    await new Promise<void>((resolve) => {
      server.listen(0, () => {
        serverPort = (server.address() as any).port;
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
    vi.spyOn(UserModel, 'findById').mockResolvedValue(mockUser as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
  });

  /* ==========================================================================
     ROOM TYPES TESTS
     ========================================================================== */

  it('POST /api/v1/hotel/room-types - successfully creates room type with integer paise (Rule #3)', async () => {
    vi.spyOn(RoomTypeModel, 'findOne').mockResolvedValue(null);
    vi.spyOn(RoomTypeModel, 'create').mockResolvedValue(mockRoomType as any);

    const res = await request(app)
      .post('/api/v1/hotel/room-types')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Deluxe Suite',
        code: 'DLX',
        description: 'Spacious deluxe room with balcony',
        basePriceInPaise: 450000,
        maxAdults: 2,
        maxChildren: 1,
        amenities: ['WiFi', 'AC', 'MiniBar'],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.code).toBe('DLX');
    expect(res.body.data.basePriceInPaise).toBe(450000);
  });

  it('POST /api/v1/hotel/room-types - rejects duplicate room type code within same business', async () => {
    vi.spyOn(RoomTypeModel, 'findOne').mockResolvedValue(mockRoomType as any);

    const res = await request(app)
      .post('/api/v1/hotel/room-types')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Duplicate Deluxe',
        code: 'DLX',
        basePriceInPaise: 500000,
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ROOM_TYPE_CODE_EXISTS');
  });

  it('GET /api/v1/hotel/room-types - lists room types scoped by business', async () => {
    vi.spyOn(RoomTypeModel, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue([mockRoomType]),
    } as any);

    const res = await request(app)
      .get('/api/v1/hotel/room-types')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Deluxe Suite');
  });

  /* ==========================================================================
     ROOMS TESTS
     ========================================================================== */

  it('POST /api/v1/hotel/rooms - creates room with unique roomNumber in active branch', async () => {
    vi.spyOn(RoomTypeModel, 'findOne').mockResolvedValue(mockRoomType as any);
    vi.spyOn(RoomModel, 'findOne').mockResolvedValue(null);
    vi.spyOn(RoomModel, 'create').mockResolvedValue(mockRoom as any);

    const res = await request(app)
      .post('/api/v1/hotel/rooms')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        roomNumber: '101',
        floor: '1st Floor',
        roomTypeId: roomType1Id,
        status: RoomStatus.AVAILABLE,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.roomNumber).toBe('101');
    expect(res.body.data.floor).toBe('1st Floor');
  });

  it('POST /api/v1/hotel/rooms - rejects duplicate room number in same branch', async () => {
    vi.spyOn(RoomTypeModel, 'findOne').mockResolvedValue(mockRoomType as any);
    vi.spyOn(RoomModel, 'findOne').mockResolvedValue(mockRoom as any);

    const res = await request(app)
      .post('/api/v1/hotel/rooms')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        roomNumber: '101',
        floor: '1st Floor',
        roomTypeId: roomType1Id,
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ROOM_NUMBER_EXISTS');
  });

  it('PATCH /api/v1/hotel/rooms/:id/status - updates status and broadcasts socket event', async () => {
    const mutableRoom = {
      ...mockRoom,
      status: RoomStatus.AVAILABLE,
      save: vi.fn().mockResolvedValue(true),
      populate: vi.fn().mockReturnThis(),
    };

    vi.spyOn(RoomModel, 'findOne').mockReturnValue({
      populate: vi.fn().mockResolvedValue(mutableRoom),
    } as any);

    // Setup client socket connected to test server
    const clientSocket: ClientSocket = Client(`http://localhost:${serverPort}`, {
      auth: { token: ownerToken },
      transports: ['websocket'],
    });

    await new Promise<void>((resolve) => {
      clientSocket.on('connect', () => {
        clientSocket.emit('join_room', `business:${businessAId}:branch:${branchAId}:hotel`, () => {
          resolve();
        });
      });
    });

    const socketPromise = new Promise<any>((resolve) => {
      clientSocket.on(SocketEvents.ROOM_STATUS_CHANGED, (payload) => {
        resolve(payload);
      });
    });

    const res = await request(app)
      .patch(`/api/v1/hotel/rooms/${room1Id}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: RoomStatus.DIRTY,
        notes: 'Guest checked out at 11:00 AM',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe(RoomStatus.DIRTY);

    const broadcast = await socketPromise;
    expect(broadcast.roomId).toBe(room1Id);
    expect(broadcast.status).toBe(RoomStatus.DIRTY);
    expect(broadcast.previousStatus).toBe(RoomStatus.AVAILABLE);

    clientSocket.disconnect();
  });

  it('Tenant Isolation - rejects room access across different business tenants', async () => {
    vi.spyOn(UserModel, 'findById').mockResolvedValue({
      _id: '607f1f77bcf86cd799439002',
      email: 'owner@otherhotel.com',
      name: 'Other Owner',
      isActive: true,
    } as any);

    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue({
      _id: '607f1f77bcf86cd799439006',
      userId: '607f1f77bcf86cd799439002',
      businessId: businessBId,
      role: SystemRoles.OWNER,
      assignedBranchIds: [branchBId],
      status: 'active',
    } as any);

    // Business B tries to query room from Business A
    vi.spyOn(RoomModel, 'findOne').mockReturnValue({
      populate: vi.fn().mockResolvedValue(null), // Room not found in Business B's scope
    } as any);

    const res = await request(app)
      .get(`/api/v1/hotel/rooms/${room1Id}`)
      .set('Authorization', `Bearer ${businessBToken}`);

    expect(res.status).toBe(404);
  });
});
