import { Types } from 'mongoose';
import { RoomTypeModel } from '../../models/RoomType.model';
import { RoomModel } from '../../models/Room.model';
import { AuthScope } from '@rms/types';
import { RoomStatus, SocketEvents } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { emitToBranchRoom } from '../../realtime/socket';
import { escapeRegex } from '../../utils/regex';
import { executeBoundedList } from '../../utils/pagination';

export interface CreateRoomTypeDTO {
  name: string;
  code: string;
  description?: string;
  basePriceInPaise: number;
  maxAdults?: number;
  maxChildren?: number;
  amenities?: string[];
  photos?: string[];
  isActive?: boolean;
}

export type UpdateRoomTypeDTO = Partial<CreateRoomTypeDTO>;

export interface CreateRoomDTO {
  roomNumber: string;
  floor: string;
  roomTypeId: string;
  status?: RoomStatus;
  keyCardCode?: string;
  notes?: string;
  isActive?: boolean;
}

export type UpdateRoomDTO = Partial<CreateRoomDTO>;

export class HotelService {
  /* ==========================================================================
     ROOM TYPES
     ========================================================================== */

  public static async createRoomType(scope: AuthScope, dto: CreateRoomTypeDTO) {
    const existing = await RoomTypeModel.findOne({
      businessId: scope.businessId,
      code: dto.code.trim().toUpperCase(),
    });

    if (existing) {
      throw new AppError(
        `Room type with code "${dto.code.toUpperCase()}" already exists`,
        409,
        'ROOM_TYPE_CODE_EXISTS'
      );
    }

    const roomType = await RoomTypeModel.create({
      businessId: new Types.ObjectId(scope.businessId),
      name: dto.name.trim(),
      code: dto.code.trim().toUpperCase(),
      description: dto.description?.trim(),
      basePriceInPaise: dto.basePriceInPaise,
      maxAdults: dto.maxAdults ?? 2,
      maxChildren: dto.maxChildren ?? 0,
      amenities: dto.amenities ?? [],
      photos: dto.photos ?? [],
      isActive: dto.isActive !== undefined ? dto.isActive : true,
    });

    return this.serializeRoomType(roomType);
  }

  public static async listRoomTypes(
    scope: AuthScope,
    query: { isActive?: boolean; search?: string; page?: number; limit?: number }
  ) {
    const filter: any = { businessId: scope.businessId };

    if (query.isActive !== undefined) {
      filter.isActive = query.isActive;
    }

    if (query.search) {
      const safeSearch = escapeRegex(query.search.trim());
      filter.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { code: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const cursor = RoomTypeModel.find(filter).sort({ name: 1 });
    const { docs: roomTypes, meta } = await executeBoundedList(cursor, RoomTypeModel, filter, {
      page: query.page,
      limit: query.limit,
      defaultLimit: 100,
    });
    return { items: roomTypes.map((rt) => this.serializeRoomType(rt)), meta };
  }

  public static async getRoomTypeById(scope: AuthScope, id: string) {
    const roomType = await RoomTypeModel.findOne({
      _id: id,
      businessId: scope.businessId,
    });

    if (!roomType) {
      throw new AppError('Room type not found', 404, 'ROOM_TYPE_NOT_FOUND');
    }

    return this.serializeRoomType(roomType);
  }

  public static async updateRoomType(
    scope: AuthScope,
    id: string,
    dto: UpdateRoomTypeDTO
  ) {
    const roomType = await RoomTypeModel.findOne({
      _id: id,
      businessId: scope.businessId,
    });

    if (!roomType) {
      throw new AppError('Room type not found', 404, 'ROOM_TYPE_NOT_FOUND');
    }

    if (dto.code && dto.code.trim().toUpperCase() !== roomType.code) {
      const codeExists = await RoomTypeModel.findOne({
        businessId: scope.businessId,
        code: dto.code.trim().toUpperCase(),
        _id: { $ne: id },
      });
      if (codeExists) {
        throw new AppError(
          `Room type code "${dto.code.toUpperCase()}" is already in use`,
          409,
          'ROOM_TYPE_CODE_EXISTS'
        );
      }
      roomType.code = dto.code.trim().toUpperCase();
    }

    if (dto.name !== undefined) roomType.name = dto.name.trim();
    if (dto.description !== undefined) roomType.description = dto.description.trim();
    if (dto.basePriceInPaise !== undefined) roomType.basePriceInPaise = dto.basePriceInPaise;
    if (dto.maxAdults !== undefined) roomType.maxAdults = dto.maxAdults;
    if (dto.maxChildren !== undefined) roomType.maxChildren = dto.maxChildren;
    if (dto.amenities !== undefined) roomType.amenities = dto.amenities;
    if (dto.photos !== undefined) roomType.photos = dto.photos;
    if (dto.isActive !== undefined) roomType.isActive = dto.isActive;

    await roomType.save();
    return this.serializeRoomType(roomType);
  }

  public static async deleteRoomType(scope: AuthScope, id: string) {
    const roomType = await RoomTypeModel.findOne({
      _id: id,
      businessId: scope.businessId,
    });

    if (!roomType) {
      throw new AppError('Room type not found', 404, 'ROOM_TYPE_NOT_FOUND');
    }

    const linkedRoomsCount = await RoomModel.countDocuments({
      businessId: scope.businessId,
      roomTypeId: id,
      isActive: true,
    });

    if (linkedRoomsCount > 0) {
      throw new AppError(
        `Cannot delete room type: ${linkedRoomsCount} active room(s) are assigned to it`,
        400,
        'ROOM_TYPE_IN_USE'
      );
    }

    await RoomTypeModel.deleteOne({ _id: id });
    return { success: true, message: 'Room type deleted successfully' };
  }

  /* ==========================================================================
     ROOMS
     ========================================================================== */

  public static async createRoom(scope: AuthScope, dto: CreateRoomDTO) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required for room operations', 400, 'BRANCH_REQUIRED');
    }

    // Verify roomType exists and belongs to this business
    const roomType = await RoomTypeModel.findOne({
      _id: dto.roomTypeId,
      businessId: scope.businessId,
      isActive: true,
    });

    if (!roomType) {
      throw new AppError('Invalid or inactive room type', 400, 'INVALID_ROOM_TYPE');
    }

    // Check duplicate roomNumber in active branch
    const duplicate = await RoomModel.findOne({
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      roomNumber: dto.roomNumber.trim(),
    });

    if (duplicate) {
      throw new AppError(
        `Room "${dto.roomNumber.trim()}" already exists in this branch`,
        409,
        'ROOM_NUMBER_EXISTS'
      );
    }

    const room = await RoomModel.create({
      businessId: new Types.ObjectId(scope.businessId),
      branchId: new Types.ObjectId(scope.activeBranchId),
      roomNumber: dto.roomNumber.trim(),
      floor: dto.floor.trim(),
      roomTypeId: new Types.ObjectId(dto.roomTypeId),
      status: dto.status || RoomStatus.AVAILABLE,
      keyCardCode: dto.keyCardCode?.trim(),
      notes: dto.notes?.trim(),
      isActive: dto.isActive !== undefined ? dto.isActive : true,
    });

    await room.populate('roomTypeId');
    return this.serializeRoom(room);
  }

  public static async listRooms(
    scope: AuthScope,
    query: {
      roomTypeId?: string;
      floor?: string;
      status?: RoomStatus;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required for room operations', 400, 'BRANCH_REQUIRED');
    }

    const filter: any = {
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    };

    if (query.roomTypeId) filter.roomTypeId = query.roomTypeId;
    if (query.floor && query.floor !== 'all') filter.floor = query.floor;
    if (query.status) filter.status = query.status;
    if (query.search) {
      filter.roomNumber = { $regex: escapeRegex(query.search.trim()), $options: 'i' };
    }

    const cursor = RoomModel.find(filter)
      .populate('roomTypeId')
      .sort({ floor: 1, roomNumber: 1 });

    const { docs: rooms, meta } = await executeBoundedList(cursor, RoomModel, filter, {
      page: query.page,
      limit: query.limit,
      defaultLimit: 100,
    });

    return { items: rooms.map((r) => this.serializeRoom(r)), meta };
  }

  public static async getRoomById(scope: AuthScope, id: string) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required for room operations', 400, 'BRANCH_REQUIRED');
    }

    const room = await RoomModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    }).populate('roomTypeId');

    if (!room) {
      throw new AppError('Room not found in this branch', 404, 'ROOM_NOT_FOUND');
    }

    return this.serializeRoom(room);
  }

  public static async updateRoom(scope: AuthScope, id: string, dto: UpdateRoomDTO) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required for room operations', 400, 'BRANCH_REQUIRED');
    }

    const room = await RoomModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!room) {
      throw new AppError('Room not found in this branch', 404, 'ROOM_NOT_FOUND');
    }

    if (dto.roomTypeId) {
      const roomType = await RoomTypeModel.findOne({
        _id: dto.roomTypeId,
        businessId: scope.businessId,
        isActive: true,
      });
      if (!roomType) {
        throw new AppError('Invalid or inactive room type', 400, 'INVALID_ROOM_TYPE');
      }
      room.roomTypeId = new Types.ObjectId(dto.roomTypeId);
    }

    if (dto.roomNumber && dto.roomNumber.trim() !== room.roomNumber) {
      const duplicate = await RoomModel.findOne({
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        roomNumber: dto.roomNumber.trim(),
        _id: { $ne: id },
      });
      if (duplicate) {
        throw new AppError(
          `Room "${dto.roomNumber.trim()}" already exists in this branch`,
          409,
          'ROOM_NUMBER_EXISTS'
        );
      }
      room.roomNumber = dto.roomNumber.trim();
    }

    if (dto.floor !== undefined) room.floor = dto.floor.trim();
    if (dto.keyCardCode !== undefined) room.keyCardCode = dto.keyCardCode?.trim();
    if (dto.notes !== undefined) room.notes = dto.notes?.trim();
    if (dto.status !== undefined) room.status = dto.status;
    if (dto.isActive !== undefined) room.isActive = dto.isActive;

    await room.save();
    await room.populate('roomTypeId');
    return this.serializeRoom(room);
  }

  public static async updateRoomStatus(
    scope: AuthScope,
    id: string,
    status: RoomStatus,
    notes?: string
  ) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required for room operations', 400, 'BRANCH_REQUIRED');
    }

    const room = await RoomModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    }).populate('roomTypeId');

    if (!room) {
      throw new AppError('Room not found in this branch', 404, 'ROOM_NOT_FOUND');
    }

    const previousStatus = room.status;
    room.status = status;
    if (notes !== undefined) {
      room.notes = notes.trim();
    }
    await room.save();

    // Broadcast room status change in realtime to branch hotel & floor channels (Rule #5)
    const payload = {
      roomId: room._id.toString(),
      roomNumber: room.roomNumber,
      previousStatus,
      status,
      notes: room.notes,
      updatedAt: room.updatedAt,
    };

    emitToBranchRoom(scope.businessId, scope.activeBranchId, 'hotel', SocketEvents.ROOM_STATUS_CHANGED, payload);
    emitToBranchRoom(scope.businessId, scope.activeBranchId, 'floor', SocketEvents.ROOM_STATUS_CHANGED, payload);

    return this.serializeRoom(room);
  }

  /* ==========================================================================
     SERIALIZATION HELPERS
     ========================================================================== */

  private static serializeRoomType(rt: any) {
    return {
      id: rt._id.toString(),
      businessId: rt.businessId.toString(),
      name: rt.name,
      code: rt.code,
      description: rt.description,
      basePriceInPaise: rt.basePriceInPaise,
      maxAdults: rt.maxAdults,
      maxChildren: rt.maxChildren,
      amenities: rt.amenities || [],
      photos: rt.photos || [],
      isActive: rt.isActive,
      createdAt: rt.createdAt,
      updatedAt: rt.updatedAt,
    };
  }

  private static serializeRoom(r: any) {
    const roomType = r.roomTypeId && typeof r.roomTypeId === 'object' && r.roomTypeId._id
      ? this.serializeRoomType(r.roomTypeId)
      : undefined;

    return {
      id: r._id.toString(),
      businessId: r.businessId.toString(),
      branchId: r.branchId.toString(),
      roomNumber: r.roomNumber,
      floor: r.floor,
      roomTypeId: roomType?.id || (r.roomTypeId ? r.roomTypeId.toString() : ''),
      roomType,
      status: r.status,
      keyCardCode: r.keyCardCode,
      notes: r.notes,
      isActive: r.isActive,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }
}
