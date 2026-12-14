import { describe, it, expect, vi, beforeEach, afterAll, beforeAll } from 'vitest';
import request from 'supertest';
import http from 'http';
import { createApp } from '../../src/app';
import { RoomTypeModel } from '../../src/models/RoomType.model';
import { RoomModel } from '../../src/models/Room.model';
import { ReservationModel } from '../../src/models/Reservation.model';
import { OrderModel } from '../../src/models/Order.model';
import { HousekeepingTaskModel } from '../../src/models/HousekeepingTask.model';
import { UserModel } from '../../src/models/User.model';
import { MembershipModel } from '../../src/models/Membership.model';
import {
  SystemRoles,
  RoomStatus,
  ReservationStatus,
  HousekeepingTaskType,
  HousekeepingTaskPriority,
  HousekeepingTaskStatus,
} from '@rms/constants';
import { generateAccessToken } from '../../src/utils/token';
import { initSocketServer } from '../../src/realtime/socket';

describe('Housekeeping & Room Folio Integration Tests (Sunday 20)', () => {
  const app = createApp();
  let server: http.Server;

  const businessAId = '507f1f77bcf86cd799439001';
  const userAId = '507f1f77bcf86cd799439002';
  const branchAId = '507f1f77bcf86cd799439003';

  const roomType1Id = '507f1f77bcf86cd799439011';
  const room1Id = '507f1f77bcf86cd799439021';
  const reservation1Id = '507f1f77bcf86cd799439031';
  const task1Id = '507f1f77bcf86cd799439041';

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
    basePriceInPaise: 450000,
    isActive: true,
  };

  const mockRoom = {
    _id: room1Id,
    businessId: businessAId,
    branchId: branchAId,
    roomNumber: '101',
    floor: '1st Floor',
    roomTypeId: mockRoomType,
    status: RoomStatus.DIRTY,
    isActive: true,
    save: vi.fn().mockResolvedValue(true),
    populate: vi.fn().mockReturnThis(),
  };

  const mockTask = {
    _id: task1Id,
    businessId: businessAId,
    branchId: branchAId,
    roomId: mockRoom,
    taskType: HousekeepingTaskType.CLEANING,
    priority: HousekeepingTaskPriority.HIGH,
    status: HousekeepingTaskStatus.PENDING,
    checklist: [
      { item: 'Change bed linen and pillowcases', completed: false },
      { item: 'Clean and sanitize bathroom & amenities', completed: false },
    ],
    notes: 'Urgent turnaround for 2 PM check-in',
    save: vi.fn().mockResolvedValue(true),
    populate: vi.fn().mockReturnThis(),
  };

  const mockReservation = {
    _id: reservation1Id,
    businessId: businessAId,
    branchId: branchAId,
    reservationNumber: 'RES-0001',
    roomId: room1Id,
    status: ReservationStatus.CHECKED_IN,
    guestSnapshot: { name: 'Aarav Sharma', phone: '9876543210' },
    checkInDate: new Date('2026-11-27'),
    totalNights: 2,
    totalAmountInPaise: 900000, // ₹9,000.00
    advancePaidInPaise: 200000, // ₹2,000.00
    save: vi.fn().mockResolvedValue(true),
    populate: vi.fn().mockReturnThis(),
  };

  const mockRoomServiceOrder = {
    _id: '507f1f77bcf86cd799439051',
    businessId: businessAId,
    branchId: branchAId,
    orderNumber: 'ORD-101',
    orderType: 'room_service',
    roomId: room1Id,
    reservationId: reservation1Id,
    grandTotal: 125000, // ₹1,250.00
    items: [{ menuItemId: 'item-1', nameSnapshot: 'Club Sandwich', priceSnapshot: 45000, quantity: 2 }],
    createdAt: new Date(),
  };

  beforeAll(async () => {
    server = http.createServer(app);
    initSocketServer(server);
    await new Promise<void>((resolve) => {
      server.listen(0, () => resolve());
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
     HOUSEKEEPING TASK TESTS
     ========================================================================== */

  it('POST /api/v1/hotel/housekeeping/tasks - creates housekeeping task linked to room', async () => {
    vi.spyOn(RoomModel, 'findOne').mockResolvedValue(mockRoom as any);
    vi.spyOn(HousekeepingTaskModel, 'create').mockResolvedValue(mockTask as any);

    const res = await request(app)
      .post('/api/v1/hotel/housekeeping/tasks')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        roomId: room1Id,
        taskType: HousekeepingTaskType.CLEANING,
        priority: HousekeepingTaskPriority.HIGH,
        notes: 'Urgent turnaround for 2 PM check-in',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.priority).toBe(HousekeepingTaskPriority.HIGH);
    expect(res.body.data.checklist).toHaveLength(2);
  });

  it('GET /api/v1/hotel/housekeeping/tasks - lists tasks scoped by branch', async () => {
    vi.spyOn(HousekeepingTaskModel, 'find').mockReturnValue({
      populate: vi.fn().mockReturnValue({
        sort: vi.fn().mockResolvedValue([mockTask]),
      }),
    } as any);

    const res = await request(app)
      .get('/api/v1/hotel/housekeeping/tasks')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].notes).toBe('Urgent turnaround for 2 PM check-in');
  });

  it('PATCH /api/v1/hotel/housekeeping/tasks/:id/status - transitions to in_progress and sets room to cleaning', async () => {
    const mutableTask = {
      ...mockTask,
      status: HousekeepingTaskStatus.PENDING,
      save: vi.fn().mockResolvedValue(true),
      populate: vi.fn().mockReturnThis(),
    };

    const mutableRoom = {
      ...mockRoom,
      status: RoomStatus.DIRTY,
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(HousekeepingTaskModel, 'findOne').mockResolvedValue(mutableTask as any);
    vi.spyOn(RoomModel, 'findOne').mockResolvedValue(mutableRoom as any);

    const res = await request(app)
      .patch(`/api/v1/hotel/housekeeping/tasks/${task1Id}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: HousekeepingTaskStatus.IN_PROGRESS,
        notes: 'Housekeeper began vacuuming',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(mutableTask.status).toBe(HousekeepingTaskStatus.IN_PROGRESS);
    expect(mutableRoom.status).toBe(RoomStatus.CLEANING);
  });

  it('PATCH /api/v1/hotel/housekeeping/tasks/:id/status - transitions to completed and sets room to available', async () => {
    const mutableTask = {
      ...mockTask,
      status: HousekeepingTaskStatus.IN_PROGRESS,
      checklist: [{ item: 'Linen change', completed: false }],
      save: vi.fn().mockResolvedValue(true),
      populate: vi.fn().mockReturnThis(),
    };

    const mutableRoom = {
      ...mockRoom,
      status: RoomStatus.CLEANING,
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(HousekeepingTaskModel, 'findOne').mockResolvedValue(mutableTask as any);
    vi.spyOn(RoomModel, 'findOne').mockResolvedValue(mutableRoom as any);

    const res = await request(app)
      .patch(`/api/v1/hotel/housekeeping/tasks/${task1Id}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        status: HousekeepingTaskStatus.COMPLETED,
        notes: 'Room inspected and spotless',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(mutableTask.status).toBe(HousekeepingTaskStatus.COMPLETED);
    expect(mutableTask.checklist[0].completed).toBe(true);
    expect(mutableRoom.status).toBe(RoomStatus.AVAILABLE); // Ready for next check-in
  });

  /* ==========================================================================
     ROOM SERVICE & ROOM FOLIO TESTS (Rule #3 Integer Paise)
     ========================================================================== */

  it('GET /api/v1/hotel/rooms/:roomId/folio - aggregates room stay and room service orders into folio balance', async () => {
    vi.spyOn(RoomModel, 'findOne').mockReturnValue({
      populate: vi.fn().mockResolvedValue(mockRoom),
    } as any);

    vi.spyOn(ReservationModel, 'findOne').mockReturnValue({
      populate: vi.fn().mockResolvedValue(mockReservation),
    } as any);

    vi.spyOn(OrderModel, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue([mockRoomServiceOrder]),
    } as any);

    const res = await request(app)
      .get(`/api/v1/hotel/rooms/${room1Id}/folio`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.hasActiveGuest).toBe(true);
    expect(res.body.data.guestName).toBe('Aarav Sharma');
    // Total charges = 900000 (stay) + 125000 (room service) = 1025000 (₹10,250.00)
    expect(res.body.data.totalChargesInPaise).toBe(1025000);
    expect(res.body.data.advancePaidInPaise).toBe(200000);
    // Balance due = 1025000 - 200000 = 825000 (₹8,250.00)
    expect(res.body.data.balanceDueInPaise).toBe(825000);
    expect(res.body.data.items).toHaveLength(2);
  });

  it('Tenant Isolation - rejects task access across different business tenants', async () => {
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

    vi.spyOn(HousekeepingTaskModel, 'findOne').mockReturnValue({
      populate: vi.fn().mockResolvedValue(null),
    } as any);

    const res = await request(app)
      .get(`/api/v1/hotel/housekeeping/tasks/${task1Id}`)
      .set('Authorization', `Bearer ${businessBToken}`);

    expect(res.status).toBe(404);
  });
});
