import { Types } from 'mongoose';
import { HousekeepingTaskModel } from '../../models/HousekeepingTask.model';
import { RoomModel } from '../../models/Room.model';
import { ReservationModel } from '../../models/Reservation.model';
import { OrderModel } from '../../models/Order.model';
import { AuthScope } from '@rms/types';
import {
  HousekeepingTaskType,
  HousekeepingTaskPriority,
  HousekeepingTaskStatus,
  RoomStatus,
  ReservationStatus,
  SocketEvents,
} from '@rms/constants';
import { AppError } from '../../utils/errors';
import { emitToBranchRoom } from '../../realtime/socket';
import { executeBoundedList } from '../../utils/pagination';

export interface CreateHousekeepingTaskDTO {
  roomId: string;
  taskType?: HousekeepingTaskType;
  priority?: HousekeepingTaskPriority;
  assignedTo?: string;
  checklist?: { item: string; completed: boolean }[];
  notes?: string;
}

export interface UpdateHousekeepingTaskDTO {
  priority?: HousekeepingTaskPriority;
  assignedTo?: string | null;
  checklist?: { item: string; completed: boolean }[];
  notes?: string;
}

export interface ListHousekeepingTasksQuery {
  status?: HousekeepingTaskStatus;
  taskType?: HousekeepingTaskType;
  priority?: HousekeepingTaskPriority;
  roomId?: string;
  assignedTo?: string;
}

export class HousekeepingService {
  /* ==========================================================================
     HOUSEKEEPING TASKS CRUD & LIFECYCLE
     ========================================================================== */

  public static async createTask(scope: AuthScope, dto: CreateHousekeepingTaskDTO) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required', 400, 'BRANCH_REQUIRED');
    }

    const room = await RoomModel.findOne({
      _id: dto.roomId,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!room) {
      throw new AppError('Room not found in this branch', 404, 'ROOM_NOT_FOUND');
    }

    const task = await HousekeepingTaskModel.create({
      businessId: new Types.ObjectId(scope.businessId),
      branchId: new Types.ObjectId(scope.activeBranchId),
      roomId: room._id,
      taskType: dto.taskType || HousekeepingTaskType.CLEANING,
      priority: dto.priority || HousekeepingTaskPriority.MEDIUM,
      status: HousekeepingTaskStatus.PENDING,
      assignedTo: dto.assignedTo ? new Types.ObjectId(dto.assignedTo) : undefined,
      checklist: dto.checklist,
      notes: dto.notes?.trim(),
      createdBy: new Types.ObjectId(scope.userId),
    });

    await task.populate(['roomId', 'assignedTo']);

    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'hotel',
      SocketEvents.HOUSEKEEPING_TASK_CREATED,
      this.serializeTask(task)
    );

    return this.serializeTask(task);
  }

  public static async listTasks(scope: AuthScope, query: ListHousekeepingTasksQuery & { page?: number; limit?: number }) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required', 400, 'BRANCH_REQUIRED');
    }

    const filter: any = {
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    };

    if (query.status) filter.status = query.status;
    if (query.taskType) filter.taskType = query.taskType;
    if (query.priority) filter.priority = query.priority;
    if (query.roomId) filter.roomId = query.roomId;
    if (query.assignedTo) filter.assignedTo = query.assignedTo;

    const cursor = HousekeepingTaskModel.find(filter)
      .populate(['roomId', 'assignedTo', 'verifiedBy'])
      .sort({ createdAt: -1 });

    const { docs: tasks, meta } = await executeBoundedList(
      cursor,
      HousekeepingTaskModel,
      filter,
      {
        page: query.page,
        limit: query.limit,
        defaultLimit: 100,
      }
    );

    return { items: tasks.map((t) => this.serializeTask(t)), meta };
  }

  public static async getTaskById(scope: AuthScope, id: string) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required', 400, 'BRANCH_REQUIRED');
    }

    const task = await HousekeepingTaskModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    }).populate(['roomId', 'assignedTo', 'verifiedBy']);

    if (!task) {
      throw new AppError('Housekeeping task not found', 404, 'TASK_NOT_FOUND');
    }

    return this.serializeTask(task);
  }

  public static async updateTask(
    scope: AuthScope,
    id: string,
    dto: UpdateHousekeepingTaskDTO
  ) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required', 400, 'BRANCH_REQUIRED');
    }

    const task = await HousekeepingTaskModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!task) {
      throw new AppError('Housekeeping task not found', 404, 'TASK_NOT_FOUND');
    }

    if (dto.priority !== undefined) task.priority = dto.priority;
    if (dto.assignedTo !== undefined) {
      task.assignedTo = dto.assignedTo ? new Types.ObjectId(dto.assignedTo) : undefined;
    }
    if (dto.checklist !== undefined) task.checklist = dto.checklist;
    if (dto.notes !== undefined) task.notes = dto.notes?.trim();

    await task.save();
    await task.populate(['roomId', 'assignedTo', 'verifiedBy']);

    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'hotel',
      SocketEvents.HOUSEKEEPING_TASK_UPDATED,
      this.serializeTask(task)
    );

    return this.serializeTask(task);
  }

  public static async transitionTaskStatus(
    scope: AuthScope,
    id: string,
    targetStatus: HousekeepingTaskStatus,
    notes?: string
  ) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required', 400, 'BRANCH_REQUIRED');
    }

    const task = await HousekeepingTaskModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!task) {
      throw new AppError('Housekeeping task not found', 404, 'TASK_NOT_FOUND');
    }

    const previousStatus = task.status;
    task.status = targetStatus;
    if (notes) task.notes = notes.trim();

    const room = await RoomModel.findOne({
      _id: task.roomId,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (targetStatus === HousekeepingTaskStatus.IN_PROGRESS) {
      task.startedAt = new Date();
      if (room && room.status !== RoomStatus.OCCUPIED) {
        room.status = RoomStatus.CLEANING;
        await room.save();
      }
    } else if (
      targetStatus === HousekeepingTaskStatus.COMPLETED ||
      targetStatus === HousekeepingTaskStatus.VERIFIED
    ) {
      task.completedAt = task.completedAt || new Date();
      if (targetStatus === HousekeepingTaskStatus.VERIFIED) {
        task.verifiedBy = new Types.ObjectId(scope.userId);
        task.verifiedAt = new Date();
      }

      // Mark all checklist items completed if completed/verified
      task.checklist.forEach((item: any) => (item.completed = true));

      // Synchronize Room Status back to AVAILABLE (FR-HOTEL-03)
      if (room && room.status !== RoomStatus.OCCUPIED) {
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

    await task.save();
    await task.populate(['roomId', 'assignedTo', 'verifiedBy']);

    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'hotel',
      SocketEvents.HOUSEKEEPING_TASK_UPDATED,
      {
        task: this.serializeTask(task),
        previousStatus,
      }
    );

    return this.serializeTask(task);
  }

  /* ==========================================================================
     ROOM SERVICE & ROOM FOLIO (Sunday 20, Rule #3)
     ========================================================================== */

  public static async getRoomFolio(scope: AuthScope, roomId: string) {
    if (!scope.activeBranchId) {
      throw new AppError('Active branch required', 400, 'BRANCH_REQUIRED');
    }

    const room = await RoomModel.findOne({
      _id: roomId,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    }).populate('roomTypeId');

    if (!room) {
      throw new AppError('Room not found', 404, 'ROOM_NOT_FOUND');
    }

    // Find active checked-in reservation for this room
    const reservation = await ReservationModel.findOne({
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      roomId: room._id,
      status: ReservationStatus.CHECKED_IN,
    }).populate('guestId');

    if (!reservation) {
      return {
        hasActiveGuest: false,
        roomId: room._id.toString(),
        roomNumber: room.roomNumber,
        status: room.status,
        totalChargesInPaise: 0,
        advancePaidInPaise: 0,
        balanceDueInPaise: 0,
        items: [],
      };
    }

    // Line Items Folio
    const items: any[] = [];

    // 1. Room Stay Charge
    items.push({
      id: `folio-stay-${reservation._id.toString()}`,
      type: 'room_charge',
      description: `Room Stay: ${reservation.totalNights} Night(s) (${(room.roomTypeId as any)?.name || 'Room'})`,
      amountInPaise: reservation.totalAmountInPaise,
      date: reservation.checkInDate,
      referenceId: reservation.reservationNumber,
    });

    // 2. Fetch all Room Service orders charged to this reservation/room
    const roomOrders = await OrderModel.find({
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      orderType: 'room_service',
      $or: [{ reservationId: reservation._id }, { roomId: room._id }],
    }).sort({ createdAt: 1 });

    let totalRoomServicePaise = 0;
    roomOrders.forEach((order) => {
      totalRoomServicePaise += order.grandTotal;
      items.push({
        id: `folio-order-${order._id.toString()}`,
        type: 'room_service_order',
        description: `Room Service Order: ${order.orderNumber} (${order.items.length} items)`,
        amountInPaise: order.grandTotal,
        date: order.createdAt,
        referenceId: order.orderNumber,
      });
    });

    const totalChargesInPaise = reservation.totalAmountInPaise + totalRoomServicePaise;
    const advancePaidInPaise = reservation.advancePaidInPaise;
    const balanceDueInPaise = Math.max(0, totalChargesInPaise - advancePaidInPaise);

    return {
      hasActiveGuest: true,
      reservationId: reservation._id.toString(),
      reservationNumber: reservation.reservationNumber,
      roomId: room._id.toString(),
      roomNumber: room.roomNumber,
      guestName: reservation.guestSnapshot.name,
      guestPhone: reservation.guestSnapshot.phone,
      totalChargesInPaise,
      advancePaidInPaise,
      balanceDueInPaise,
      items,
    };
  }

  /* ==========================================================================
     SERIALIZER
     ========================================================================== */

  private static serializeTask(t: any) {
    return {
      id: t._id.toString(),
      businessId: t.businessId.toString(),
      branchId: t.branchId.toString(),
      roomId: t.roomId?._id
        ? {
            id: t.roomId._id.toString(),
            roomNumber: t.roomId.roomNumber,
            floor: t.roomId.floor,
            status: t.roomId.status,
          }
        : t.roomId?.toString(),
      taskType: t.taskType,
      priority: t.priority,
      status: t.status,
      assignedTo: t.assignedTo?._id
        ? {
            id: t.assignedTo._id.toString(),
            name: t.assignedTo.name,
            email: t.assignedTo.email,
          }
        : t.assignedTo?.toString(),
      checklist: t.checklist || [],
      notes: t.notes,
      startedAt: t.startedAt,
      completedAt: t.completedAt,
      verifiedBy: t.verifiedBy?._id ? t.verifiedBy._id.toString() : t.verifiedBy?.toString(),
      verifiedAt: t.verifiedAt,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    };
  }
}
