import { describe, it, expect, vi, beforeEach, afterAll, beforeAll } from 'vitest';
import request from 'supertest';
import http from 'http';
import { io as Client, Socket as ClientSocket } from 'socket.io-client';
import { createApp } from '../../src/app';
import { RoomTypeModel } from '../../src/models/RoomType.model';
import { RoomModel } from '../../src/models/Room.model';
import { GuestModel } from '../../src/models/Guest.model';
import { ReservationModel } from '../../src/models/Reservation.model';
import { UserModel } from '../../src/models/User.model';
import { MembershipModel } from '../../src/models/Membership.model';
import {
  SystemRoles,
  RoomStatus,
  ReservationStatus,
  ReservationSource,
  GuestIdProofType,
  SocketEvents,
} from '@rms/constants';
import { generateAccessToken } from '../../src/utils/token';
import { initSocketServer } from '../../src/realtime/socket';

describe('Hotel Reservations & Booking Engine Integration Tests (Sunday 19)', () => {
  const app = createApp();
  let server: http.Server;
  let serverPort: number;

  const businessAId = '507f1f77bcf86cd799439001';
  const userAId = '507f1f77bcf86cd799439002';
  const branchAId = '507f1f77bcf86cd799439003';

  const guest1Id = '507f1f77bcf86cd799439010';
  const roomType1Id = '507f1f77bcf86cd799439011';
  const room1Id = '507f1f77bcf86cd799439021';
  const reservation1Id = '507f1f77bcf86cd799439031';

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

  const mockGuest = {
    _id: guest1Id,
    businessId: businessAId,
    name: 'Aarav Sharma',
    phone: '9876543210',
    email: 'aarav@example.com',
    idProofType: GuestIdProofType.AADHAAR,
    idProofNumber: '1234-5678-9012',
    address: 'Mumbai, Maharashtra',
    nationality: 'Indian',
    vipStatus: false,
    save: vi.fn().mockResolvedValue(true),
  };

  const mockRoomType = {
    _id: roomType1Id,
    businessId: businessAId,
    name: 'Deluxe Suite',
    code: 'DLX',
    basePriceInPaise: 450000, // ₹4,500.00 / night
    maxAdults: 2,
    maxChildren: 1,
    isActive: true,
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

  const mockReservation = {
    _id: reservation1Id,
    businessId: businessAId,
    branchId: branchAId,
    reservationNumber: 'RES-0001',
    guestId: mockGuest,
    guestSnapshot: {
      name: 'Aarav Sharma',
      phone: '9876543210',
      email: 'aarav@example.com',
      idProofType: GuestIdProofType.AADHAAR,
      idProofNumber: '1234-5678-9012',
    },
    roomTypeId: mockRoomType,
    roomId: mockRoom,
    checkInDate: new Date('2026-12-01T14:00:00.000Z'),
    checkOutDate: new Date('2026-12-03T11:00:00.000Z'),
    adults: 2,
    children: 0,
    status: ReservationStatus.CONFIRMED,
    source: ReservationSource.WALK_IN,
    roomRateInPaise: 450000,
    totalNights: 2,
    totalAmountInPaise: 900000, // 2 nights * 450000 = 900000 (₹9,000.00)
    advancePaidInPaise: 200000, // ₹2,000.00
    balanceAmountInPaise: 700000, // ₹7,000.00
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
     GUEST PROFILE TESTS
     ========================================================================== */

  it('POST /api/v1/hotel/guests - creates guest profile with KYC details', async () => {
    vi.spyOn(GuestModel, 'findOne').mockResolvedValue(null);
    vi.spyOn(GuestModel, 'create').mockResolvedValue(mockGuest as any);

    const res = await request(app)
      .post('/api/v1/hotel/guests')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Aarav Sharma',
        phone: '9876543210',
        email: 'aarav@example.com',
        idProofType: GuestIdProofType.AADHAAR,
        idProofNumber: '1234-5678-9012',
        address: 'Mumbai, Maharashtra',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Aarav Sharma');
    expect(res.body.data.phone).toBe('9876543210');
  });

  /* ==========================================================================
     AVAILABILITY ENGINE TESTS
     ========================================================================== */

  it('GET /api/v1/hotel/availability - returns available rooms excluding conflicting bookings', async () => {
    vi.spyOn(RoomModel, 'find').mockReturnValue({
      populate: vi.fn().mockResolvedValue([mockRoom]),
    } as any);

    // No conflicting reservations
    vi.spyOn(ReservationModel, 'find').mockResolvedValue([]);

    const res = await request(app)
      .get('/api/v1/hotel/availability')
      .set('Authorization', `Bearer ${ownerToken}`)
      .query({
        checkInDate: '2026-12-01T14:00:00.000Z',
        checkOutDate: '2026-12-03T11:00:00.000Z',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.availableCount).toBe(1);
    expect(res.body.data.availableRooms[0].roomNumber).toBe('101');
  });

  /* ==========================================================================
     RESERVATION CREATION & RULE #3 PRICING
     ========================================================================== */

  it('POST /api/v1/hotel/reservations - books reservation with integer paise rates and nights', async () => {
    vi.spyOn(GuestModel, 'findOne').mockResolvedValue(mockGuest as any);
    vi.spyOn(RoomTypeModel, 'findOne').mockResolvedValue(mockRoomType as any);
    vi.spyOn(RoomModel, 'findOne').mockResolvedValue(mockRoom as any);
    vi.spyOn(ReservationModel, 'findOne').mockResolvedValue(null); // No conflict
    vi.spyOn(ReservationModel, 'countDocuments').mockResolvedValue(0);
    vi.spyOn(ReservationModel, 'create').mockResolvedValue(mockReservation as any);

    const res = await request(app)
      .post('/api/v1/hotel/reservations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        guestId: guest1Id,
        roomTypeId: roomType1Id,
        roomId: room1Id,
        checkInDate: '2026-12-01T14:00:00.000Z',
        checkOutDate: '2026-12-03T11:00:00.000Z',
        adults: 2,
        advancePaidInPaise: 200000,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.reservationNumber).toBe('RES-0001');
    expect(res.body.data.totalNights).toBe(2);
    expect(res.body.data.totalAmountInPaise).toBe(900000); // Rule #3
    expect(res.body.data.balanceAmountInPaise).toBe(700000);
  });

  it('POST /api/v1/hotel/reservations - prevents double-booking when room is occupied on overlapping dates', async () => {
    vi.spyOn(GuestModel, 'findOne').mockResolvedValue(mockGuest as any);
    vi.spyOn(RoomTypeModel, 'findOne').mockResolvedValue(mockRoomType as any);
    vi.spyOn(RoomModel, 'findOne').mockResolvedValue(mockRoom as any);
    // Conflict exists
    vi.spyOn(ReservationModel, 'findOne').mockResolvedValue(mockReservation as any);

    const res = await request(app)
      .post('/api/v1/hotel/reservations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        guestId: guest1Id,
        roomTypeId: roomType1Id,
        roomId: room1Id,
        checkInDate: '2026-12-02T14:00:00.000Z',
        checkOutDate: '2026-12-04T11:00:00.000Z',
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ROOM_ALREADY_BOOKED');
  });

  /* ==========================================================================
     CHECK-IN & CHECK-OUT LIFECYCLE
     ========================================================================== */

  it('POST /api/v1/hotel/reservations/:id/check-in - transitions reservation to checked_in and room to occupied', async () => {
    const mutableReservation = {
      ...mockReservation,
      status: ReservationStatus.CONFIRMED,
      save: vi.fn().mockResolvedValue(true),
      populate: vi.fn().mockReturnThis(),
    };

    const mutableRoom = {
      ...mockRoom,
      status: RoomStatus.AVAILABLE,
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(ReservationModel, 'findOne').mockResolvedValue(mutableReservation as any);
    vi.spyOn(RoomModel, 'findOne').mockResolvedValue(mutableRoom as any);

    const res = await request(app)
      .post(`/api/v1/hotel/reservations/${reservation1Id}/check-in`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ notes: 'Keycard KC-101-A handed over' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe(ReservationStatus.CHECKED_IN);
    expect(mutableRoom.status).toBe(RoomStatus.OCCUPIED);
  });

  it('POST /api/v1/hotel/reservations/:id/check-out - transitions reservation to checked_out and marks room dirty', async () => {
    const checkedInReservation = {
      ...mockReservation,
      status: ReservationStatus.CHECKED_IN,
      roomId: room1Id,
      save: vi.fn().mockResolvedValue(true),
      populate: vi.fn().mockReturnThis(),
    };

    const occupiedRoom = {
      ...mockRoom,
      status: RoomStatus.OCCUPIED,
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(ReservationModel, 'findOne').mockResolvedValue(checkedInReservation as any);
    vi.spyOn(RoomModel, 'findOne').mockResolvedValue(occupiedRoom as any);

    const res = await request(app)
      .post(`/api/v1/hotel/reservations/${reservation1Id}/check-out`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ notes: 'Checkout completed. Full settlement cleared.' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe(ReservationStatus.CHECKED_OUT);
    expect(occupiedRoom.status).toBe(RoomStatus.DIRTY); // Housekeeping trigger (FR-HOTEL-03)
  });

  it('Tenant Isolation - rejects reservation access across different business tenants', async () => {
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

    // Business B tries to query Business A reservation
    vi.spyOn(ReservationModel, 'findOne').mockReturnValue({
      populate: vi.fn().mockResolvedValue(null),
    } as any);

    const res = await request(app)
      .get(`/api/v1/hotel/reservations/${reservation1Id}`)
      .set('Authorization', `Bearer ${businessBToken}`);

    expect(res.status).toBe(404);
  });
});
