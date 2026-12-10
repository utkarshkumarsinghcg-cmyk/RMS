import crypto from 'crypto';
import mongoose, { Types } from 'mongoose';
import { ReservationModel } from '../../models/Reservation.model';
import { GuestModel } from '../../models/Guest.model';
import { RoomModel } from '../../models/Room.model';
import { RoomTypeModel } from '../../models/RoomType.model';
import { AuthScope } from '@rms/types';
import {
  ReservationStatus,
  ReservationSource,
  RoomStatus,
  SocketEvents,
  GuestIdProofType,
} from '@rms/constants';
import { AppError } from '../../utils/errors';
import { emitToBranchRoom } from '../../realtime/socket';
import { escapeRegex } from '../../utils/regex';
import { executeBoundedList } from '../../utils/pagination';

export interface CreateGuestDTO {
  name: string;
  phone: string;
  email?: string;
  idProofType?: GuestIdProofType;
  idProofNumber?: string;
  address?: string;
  nationality?: string;
  vipStatus?: boolean;
  notes?: string;
}

export interface CreateReservationDTO {
  guestId?: string;
  guest?: CreateGuestDTO;
  roomTypeId: string;
  roomId?: string;
  checkInDate: string;
  checkOutDate: string;
  adults?: number;
  children?: number;
  source?: ReservationSource;
  advancePaidInPaise?: number;
  specialRequests?: string;
}

export interface ListReservationsQuery {
  status?: ReservationStatus;
  roomTypeId?: string;
  roomId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export class ReservationService {
  /* ==========================================================================
     GUEST MANAGEMENT
     ========================================================================== */

  public static async createOrFindGuest(scope: AuthScope, dto: CreateGuestDTO) {
    const cleanPhone = dto.phone.trim();
    let guest = await GuestModel.findOne({
      businessId: scope.businessId,
      phone: cleanPhone,
    });

    if (guest) {
      if (dto.name && dto.name.trim() !== guest.name) guest.name = dto.name.trim();
      if (dto.email !== undefined) guest.email = dto.email?.trim().toLowerCase();
      if (dto.idProofType) guest.idProofType = dto.idProofType;
      if (dto.idProofNumber) guest.idProofNumber = dto.idProofNumber.trim();
      if (dto.address !== undefined) guest.address = dto.address?.trim();
      if (dto.vipStatus !== undefined) guest.vipStatus = dto.vipStatus;
      await guest.save();
      return this.serializeGuest(guest);
    }

    guest = await GuestModel.create({
      businessId: new Types.ObjectId(scope.businessId),
      name: dto.name.trim(),
      phone: cleanPhone,
      email: dto.email?.trim().toLowerCase(),
      idProofType: dto.idProofType,
      idProofNumber: dto.idProofNumber?.trim(),
      address: dto.address?.trim(),
      nationality: dto.nationality?.trim() || 'Indian',
      vipStatus: dto.vipStatus ?? false,
      notes: dto.notes?.trim(),
    });

    return this.serializeGuest(guest);
  }

  public static async listGuests(
    scope: AuthScope,
    query: { search?: string; vipStatus?: boolean; page?: number; limit?: number }
  ) {
    const filter: any = { businessId: scope.businessId };

    if (query.vipStatus !== undefined) {
      filter.vipStatus = query.vipStatus;
    }

    if (query.search) {
      const regex = { $regex: escapeRegex(query.search.trim()), $options: 'i' };
      filter.$or = [{ name: regex }, { phone: regex }, { email: regex }];
    }

    const cursor = GuestModel.find(filter).sort({ name: 1 });
    const { docs: guests, meta } = await executeBoundedList(cursor, GuestModel, filter, {
      page: query.page,
      limit: query.limit,
      defaultLimit: 100,
    });
    return { items: guests.map((g) => this.serializeGuest(g)), meta };
  }

  public static async getGuestById(scope: AuthScope, id: string) {
    const guest = await GuestModel.findOne({
      _id: id,
      businessId: scope.businessId,
    });

    if (!guest) {
      throw new AppError('Guest profile not found', 404, 'GUEST_NOT_FOUND');
    }

    return this.serializeGuest(guest);
  }

  public static async updateGuest(scope: AuthScope, id: string, dto: Partial<CreateGuestDTO>) {
    const guest = await GuestModel.findOne({
      _id: id,
      businessId: scope.businessId,
    });

    if (!guest) {
      throw new AppError('Guest profile not found', 404, 'GUEST_NOT_FOUND');
    }

    if (dto.name !== undefined) guest.name = dto.name.trim();
    if (dto.phone !== undefined) guest.phone = dto.phone.trim();
    if (dto.email !== undefined) guest.email = dto.email?.trim().toLowerCase();
    if (dto.idProofType !== undefined) guest.idProofType = dto.idProofType;
    if (dto.idProofNumber !== undefined) guest.idProofNumber = dto.idProofNumber?.trim();
    if (dto.address !== undefined) guest.address = dto.address?.trim();
    if (dto.nationality !== undefined) guest.nationality = dto.nationality?.trim();
    if (dto.vipStatus !== undefined) guest.vipStatus = dto.vipStatus;
    if (dto.notes !== undefined) guest.notes = dto.notes?.trim();

    await guest.save();
    return this.serializeGuest(guest);
  }

  /* ==========================================================================
     AVAILABILITY ENGINE
     ========================================================================== */

  public static async checkAvailability(
    scope: AuthScope,
    params: { checkInDate: string; checkOutDate: string; roomTypeId?: string }
  ) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required for availability checks', 400, 'BRANCH_REQUIRED');
    }

    const checkIn = new Date(params.checkInDate);
    const checkOut = new Date(params.checkOutDate);

    if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime())) {
      throw new AppError('Invalid date format for checkInDate or checkOutDate', 400, 'INVALID_DATES');
    }

    if (checkOut <= checkIn) {
      throw new AppError('checkOutDate must be after checkInDate', 400, 'INVALID_DATE_RANGE');
    }

    // 1. Find all active rooms in branch matching roomType (if specified)
    const roomFilter: any = {
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      isActive: true,
      status: { $ne: RoomStatus.OUT_OF_ORDER },
    };

    if (params.roomTypeId) {
      roomFilter.roomTypeId = new Types.ObjectId(params.roomTypeId);
    }

    const allRooms = await RoomModel.find(roomFilter).populate('roomTypeId');

    // 2. Find conflicting active reservations during this date window (including unassigned roomType holds)
    const reservationConflictFilter: any = {
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      status: { $in: [ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN] },
      checkInDate: { $lt: checkOut },
      checkOutDate: { $gt: checkIn },
    };
    if (params.roomTypeId) {
      reservationConflictFilter.roomTypeId = new Types.ObjectId(params.roomTypeId);
    }

    const conflictingReservations = await ReservationModel.find(reservationConflictFilter);

    const bookedRoomIds = new Set<string>();
    const unassignedHoldsByType = new Map<string, number>();

    for (const r of conflictingReservations) {
      if (r.roomId) {
        bookedRoomIds.add(r.roomId.toString());
      } else if (r.roomTypeId) {
        const rtId = r.roomTypeId.toString();
        unassignedHoldsByType.set(rtId, (unassignedHoldsByType.get(rtId) || 0) + 1);
      }
    }

    // 3. Filter unbooked rooms and deduct unassigned roomType capacity holds
    const candidateRooms = allRooms.filter((r) => !bookedRoomIds.has(r._id.toString()));
    const availableRooms = candidateRooms.filter((r) => {
      const rtId = (r.roomTypeId as any)?._id?.toString() || r.roomTypeId?.toString();
      if (!rtId) return true;
      const holds = unassignedHoldsByType.get(rtId) || 0;
      if (holds > 0) {
        unassignedHoldsByType.set(rtId, holds - 1);
        return false;
      }
      return true;
    });

    return {
      checkInDate: checkIn.toISOString(),
      checkOutDate: checkOut.toISOString(),
      totalRooms: allRooms.length,
      availableCount: availableRooms.length,
      availableRooms: availableRooms.map((r) => ({
        id: r._id.toString(),
        roomNumber: r.roomNumber,
        floor: r.floor,
        roomTypeId: (r.roomTypeId as any)?._id?.toString() || r.roomTypeId?.toString(),
        roomTypeName: (r.roomTypeId as any)?.name || 'Standard',
        basePriceInPaise: (r.roomTypeId as any)?.basePriceInPaise || 0,
      })),
    };
  }

  /* ==========================================================================
     RESERVATION LIFECYCLE
     ========================================================================== */

  public static async createReservation(scope: AuthScope, dto: CreateReservationDTO) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required for reservations', 400, 'BRANCH_REQUIRED');
    }

    const checkIn = new Date(dto.checkInDate);
    const checkOut = new Date(dto.checkOutDate);

    if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime())) {
      throw new AppError('Invalid checkInDate or checkOutDate format', 400, 'INVALID_DATES');
    }

    if (checkOut <= checkIn) {
      throw new AppError('checkOutDate must be after checkInDate', 400, 'INVALID_DATE_RANGE');
    }

    // Calculate total nights
    const diffTime = checkOut.getTime() - checkIn.getTime();
    const totalNights = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

    // 1. Resolve Guest
    let guestDoc: any;
    if (dto.guestId) {
      guestDoc = await GuestModel.findOne({
        _id: dto.guestId,
        businessId: scope.businessId,
      });
      if (!guestDoc) {
        throw new AppError('Specified guest profile not found', 404, 'GUEST_NOT_FOUND');
      }
    } else if (dto.guest) {
      guestDoc = await GuestModel.findOne({
        businessId: scope.businessId,
        phone: dto.guest.phone.trim(),
      });
      if (!guestDoc) {
        guestDoc = await GuestModel.create({
          businessId: new Types.ObjectId(scope.businessId),
          name: dto.guest.name.trim(),
          phone: dto.guest.phone.trim(),
          email: dto.guest.email?.trim().toLowerCase(),
          idProofType: dto.guest.idProofType,
          idProofNumber: dto.guest.idProofNumber?.trim(),
          vipStatus: false,
        });
      }
    } else {
      throw new AppError('Guest information is required', 400, 'GUEST_REQUIRED');
    }

    // 2. Resolve RoomType & Pricing
    const roomType = await RoomTypeModel.findOne({
      _id: dto.roomTypeId,
      businessId: scope.businessId,
      isActive: true,
    });

    if (!roomType) {
      throw new AppError('Room type not found or inactive', 404, 'ROOM_TYPE_NOT_FOUND');
    }

    // 3. Room Assignment & Overlap Conflict Verification
    let assignedRoomId: Types.ObjectId | undefined;
    if (dto.roomId) {
      const room = await RoomModel.findOne({
        _id: dto.roomId,
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        isActive: true,
      });

      if (!room) {
        throw new AppError('Selected room not found in this branch', 404, 'ROOM_NOT_FOUND');
      }

      if (room.status === RoomStatus.OUT_OF_ORDER) {
        throw new AppError('Selected room is currently out of order', 409, 'ROOM_OUT_OF_ORDER');
      }

      // Check conflict on this specific room
      const conflict = await ReservationModel.findOne({
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        roomId: room._id,
        status: { $in: [ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN] },
        checkInDate: { $lt: checkOut },
        checkOutDate: { $gt: checkIn },
      });

      if (conflict) {
        throw new AppError(
          `Room ${room.roomNumber} is already booked for these dates (Ref: ${conflict.reservationNumber})`,
          409,
          'ROOM_ALREADY_BOOKED'
        );
      }

      assignedRoomId = room._id as Types.ObjectId;
    }

    // 3b. Enforce aggregate RoomType capacity (prevents unassigned-room overbooking) on live DB
    if (mongoose.connection.readyState === 1) {
      const [sellableRoomsCount, overlappingTypeReservations] = await Promise.all([
        RoomModel.countDocuments({
          businessId: scope.businessId,
          branchId: scope.activeBranchId,
          roomTypeId: roomType._id,
          isActive: true,
          status: { $ne: RoomStatus.OUT_OF_ORDER },
        }),
        ReservationModel.countDocuments({
          businessId: scope.businessId,
          branchId: scope.activeBranchId,
          roomTypeId: roomType._id,
          status: { $in: [ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN] },
          checkInDate: { $lt: checkOut },
          checkOutDate: { $gt: checkIn },
        }),
      ]);

      if (overlappingTypeReservations >= sellableRoomsCount) {
        throw new AppError(
          `No rooms of type '${roomType.name}' remain available for selected dates`,
          409,
          'NO_ROOMS_AVAILABLE'
        );
      }
    }

    // 4. Financial Calculation in Integer Paise (Rule #3)
    const roomRateInPaise = roomType.basePriceInPaise;
    const totalAmountInPaise = roomRateInPaise * totalNights;
    const advancePaidInPaise = dto.advancePaidInPaise || 0;
    const balanceAmountInPaise = Math.max(0, totalAmountInPaise - advancePaidInPaise);

    // 5. Generate Reference Number with collision retry under concurrent bookings
    const count = await ReservationModel.countDocuments({
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    let reservation: any;
    for (let attempt = 0; attempt < 4; attempt++) {
      const suffix =
        attempt === 0 ? '' : `-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const reservationNumber = `RES-${String(count + 1 + attempt).padStart(4, '0')}${suffix}`;
      try {
        reservation = await ReservationModel.create({
          businessId: new Types.ObjectId(scope.businessId),
          branchId: new Types.ObjectId(scope.activeBranchId),
          reservationNumber,
          guestId: guestDoc._id,
          guestSnapshot: {
            name: guestDoc.name,
            phone: guestDoc.phone,
            email: guestDoc.email,
            idProofType: guestDoc.idProofType,
            idProofNumber: guestDoc.idProofNumber,
          },
          roomTypeId: roomType._id,
          roomId: assignedRoomId,
          checkInDate: checkIn,
          checkOutDate: checkOut,
          adults: dto.adults ?? 1,
          children: dto.children ?? 0,
          status: ReservationStatus.CONFIRMED,
          source: dto.source || ReservationSource.WALK_IN,
          roomRateInPaise,
          totalNights,
          totalAmountInPaise,
          advancePaidInPaise,
          balanceAmountInPaise,
          specialRequests: dto.specialRequests?.trim(),
          createdBy: new Types.ObjectId(scope.userId),
        });
        break;
      } catch (err: any) {
        if (err?.code === 11000 && err?.keyPattern?.reservationNumber && attempt < 3) {
          continue;
        }
        throw err;
      }
    }

    await reservation.populate(['roomTypeId', 'roomId', 'guestId']);

    // Realtime Broadcast
    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'hotel',
      SocketEvents.RESERVATION_CREATED,
      this.serializeReservation(reservation)
    );

    return this.serializeReservation(reservation);
  }

  public static async listReservations(scope: AuthScope, query: ListReservationsQuery) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required for reservations', 400, 'BRANCH_REQUIRED');
    }

    const filter: any = {
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    };

    if (query.status) filter.status = query.status;
    if (query.roomTypeId) filter.roomTypeId = query.roomTypeId;
    if (query.roomId) filter.roomId = query.roomId;

    if (query.startDate && query.endDate) {
      filter.checkInDate = {
        $gte: new Date(query.startDate),
        $lte: new Date(query.endDate),
      };
    }

    if (query.search) {
      const regex = { $regex: escapeRegex(query.search.trim()), $options: 'i' };
      filter.$or = [
        { reservationNumber: regex },
        { 'guestSnapshot.name': regex },
        { 'guestSnapshot.phone': regex },
      ];
    }

    const cursor = ReservationModel.find(filter)
      .populate(['roomTypeId', 'roomId', 'guestId'])
      .sort({ checkInDate: 1 });

    const { docs: reservations, meta } = await executeBoundedList(
      cursor,
      ReservationModel,
      filter,
      {
        page: query.page,
        limit: query.limit,
        defaultLimit: 100,
      }
    );

    return { items: reservations.map((r) => this.serializeReservation(r)), meta };
  }

  public static async getReservationById(scope: AuthScope, id: string) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required', 400, 'BRANCH_REQUIRED');
    }

    const reservation = await ReservationModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    }).populate(['roomTypeId', 'roomId', 'guestId']);

    if (!reservation) {
      throw new AppError('Reservation not found in this branch', 404, 'RESERVATION_NOT_FOUND');
    }

    return this.serializeReservation(reservation);
  }

  public static async checkIn(
    scope: AuthScope,
    id: string,
    dto: { roomId?: string; notes?: string }
  ) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required', 400, 'BRANCH_REQUIRED');
    }

    const reservation = await ReservationModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!reservation) {
      throw new AppError('Reservation not found', 404, 'RESERVATION_NOT_FOUND');
    }

    if (reservation.status === ReservationStatus.CHECKED_IN) {
      throw new AppError('Guest is already checked in', 400, 'ALREADY_CHECKED_IN');
    }

    if (
      reservation.status === ReservationStatus.CHECKED_OUT ||
      reservation.status === ReservationStatus.CANCELLED
    ) {
      throw new AppError(
        `Cannot check in a ${reservation.status} reservation`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    // Determine target room
    let targetRoomId = dto.roomId ? new Types.ObjectId(dto.roomId) : reservation.roomId;

    if (!targetRoomId) {
      // Find an available room of the booked roomType
      const availableRoom = await RoomModel.findOne({
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        roomTypeId: reservation.roomTypeId,
        status: { $in: [RoomStatus.AVAILABLE, RoomStatus.RESERVED] },
        isActive: true,
      });

      if (!availableRoom) {
        throw new AppError('No clean room available of this type for immediate check-in', 409, 'NO_ROOM_AVAILABLE');
      }

      targetRoomId = availableRoom._id as Types.ObjectId;
    }

    const room = await RoomModel.findOne({
      _id: targetRoomId,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!room) {
      throw new AppError('Assigned room not found', 404, 'ROOM_NOT_FOUND');
    }

    // Update Room status to OCCUPIED
    room.status = RoomStatus.OCCUPIED;
    if (dto.notes) room.notes = dto.notes.trim();
    await room.save();

    // Update Reservation
    reservation.status = ReservationStatus.CHECKED_IN;
    reservation.actualCheckInAt = new Date();
    reservation.roomId = targetRoomId;
    await reservation.save();
    await reservation.populate(['roomTypeId', 'roomId', 'guestId']);

    // Broadcast Realtime Events
    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'hotel',
      SocketEvents.RESERVATION_CHECKED_IN,
      this.serializeReservation(reservation)
    );

    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'hotel',
      SocketEvents.ROOM_STATUS_CHANGED,
      {
        roomId: room._id.toString(),
        roomNumber: room.roomNumber,
        status: RoomStatus.OCCUPIED,
        updatedAt: room.updatedAt,
      }
    );

    return this.serializeReservation(reservation);
  }

  public static async checkOut(scope: AuthScope, id: string, dto: { notes?: string }) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required', 400, 'BRANCH_REQUIRED');
    }

    const reservation = await ReservationModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!reservation) {
      throw new AppError('Reservation not found', 404, 'RESERVATION_NOT_FOUND');
    }

    if (reservation.status !== ReservationStatus.CHECKED_IN) {
      throw new AppError(
        `Cannot checkout reservation with status "${reservation.status}". Must be checked_in`,
        400,
        'NOT_CHECKED_IN'
      );
    }

    reservation.status = ReservationStatus.CHECKED_OUT;
    reservation.actualCheckOutAt = new Date();
    await reservation.save();

    // Transition Room to DIRTY for Housekeeping Turn (FR-HOTEL-03)
    if (reservation.roomId) {
      const room = await RoomModel.findOne({
        _id: reservation.roomId,
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
      });

      if (room) {
        room.status = RoomStatus.DIRTY;
        if (dto.notes) room.notes = dto.notes.trim();
        await room.save();

        emitToBranchRoom(
          scope.businessId,
          scope.activeBranchId,
          'hotel',
          SocketEvents.ROOM_STATUS_CHANGED,
          {
            roomId: room._id.toString(),
            roomNumber: room.roomNumber,
            status: RoomStatus.DIRTY,
            updatedAt: room.updatedAt,
          }
        );
      }
    }

    await reservation.populate(['roomTypeId', 'roomId', 'guestId']);

    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'hotel',
      SocketEvents.RESERVATION_CHECKED_OUT,
      this.serializeReservation(reservation)
    );

    return this.serializeReservation(reservation);
  }

  public static async cancelReservation(scope: AuthScope, id: string, reason?: string) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required', 400, 'BRANCH_REQUIRED');
    }

    const reservation = await ReservationModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!reservation) {
      throw new AppError('Reservation not found', 404, 'RESERVATION_NOT_FOUND');
    }

    if (
      reservation.status === ReservationStatus.CHECKED_IN ||
      reservation.status === ReservationStatus.CHECKED_OUT
    ) {
      throw new AppError(
        `Cannot cancel an already ${reservation.status} reservation`,
        400,
        'CANNOT_CANCEL'
      );
    }

    reservation.status = ReservationStatus.CANCELLED;
    if (reason) {
      reservation.specialRequests = reservation.specialRequests
        ? `${reservation.specialRequests} | Cancel reason: ${reason}`
        : `Cancel reason: ${reason}`;
    }
    await reservation.save();

    // If room was pre-assigned, release room back to AVAILABLE if RESERVED
    if (reservation.roomId) {
      const room = await RoomModel.findOne({
        _id: reservation.roomId,
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
      });

      if (room && room.status === RoomStatus.RESERVED) {
        room.status = RoomStatus.AVAILABLE;
        await room.save();

        emitToBranchRoom(
          scope.businessId,
          scope.activeBranchId,
          'hotel',
          SocketEvents.ROOM_STATUS_CHANGED,
          {
            roomId: room._id.toString(),
            roomNumber: room.roomNumber,
            status: RoomStatus.AVAILABLE,
            updatedAt: room.updatedAt,
          }
        );
      }
    }

    await reservation.populate(['roomTypeId', 'roomId', 'guestId']);

    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'hotel',
      SocketEvents.RESERVATION_UPDATED,
      this.serializeReservation(reservation)
    );

    return this.serializeReservation(reservation);
  }

  /* ==========================================================================
     SERIALIZERS
     ========================================================================== */

  private static serializeGuest(g: any) {
    return {
      id: g._id.toString(),
      businessId: g.businessId.toString(),
      name: g.name,
      phone: g.phone,
      email: g.email,
      idProofType: g.idProofType,
      idProofNumber: g.idProofNumber,
      address: g.address,
      nationality: g.nationality,
      vipStatus: g.vipStatus,
      notes: g.notes,
      createdAt: g.createdAt,
      updatedAt: g.updatedAt,
    };
  }

  private static serializeReservation(r: any) {
    return {
      id: r._id.toString(),
      businessId: r.businessId.toString(),
      branchId: r.branchId.toString(),
      reservationNumber: r.reservationNumber,
      guestId: r.guestId?._id ? this.serializeGuest(r.guestId) : r.guestId?.toString(),
      guestSnapshot: r.guestSnapshot,
      roomTypeId: r.roomTypeId?._id
        ? {
            id: r.roomTypeId._id.toString(),
            name: r.roomTypeId.name,
            code: r.roomTypeId.code,
            basePriceInPaise: r.roomTypeId.basePriceInPaise,
          }
        : r.roomTypeId?.toString(),
      roomId: r.roomId?._id
        ? {
            id: r.roomId._id.toString(),
            roomNumber: r.roomId.roomNumber,
            floor: r.roomId.floor,
            status: r.roomId.status,
          }
        : r.roomId?.toString(),
      checkInDate: r.checkInDate,
      checkOutDate: r.checkOutDate,
      adults: r.adults,
      children: r.children,
      status: r.status,
      source: r.source,
      roomRateInPaise: r.roomRateInPaise,
      totalNights: r.totalNights,
      totalAmountInPaise: r.totalAmountInPaise,
      advancePaidInPaise: r.advancePaidInPaise,
      balanceAmountInPaise: r.balanceAmountInPaise,
      specialRequests: r.specialRequests,
      actualCheckInAt: r.actualCheckInAt,
      actualCheckOutAt: r.actualCheckOutAt,
      invoiceId: r.invoiceId?.toString(),
      createdBy: r.createdBy?.toString(),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }
}
