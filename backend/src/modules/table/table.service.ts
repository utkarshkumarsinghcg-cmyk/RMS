import { TableModel } from '../../models/Table.model';
import { AuthScope } from '@rms/types';
import { TableStatus, SocketEvents } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { emitToBranchRoom } from '../../realtime/socket';
import { executeBoundedList } from '../../utils/pagination';

export interface CreateTableDTO {
  number: string;
  capacity: number;
  floor?: string;
}

export interface UpdateTableDTO {
  number?: string;
  capacity?: number;
  floor?: string;
}

// State Machine for Table Occupancy Lifecycle
const VALID_TABLE_TRANSITIONS: Record<TableStatus, TableStatus[]> = {
  [TableStatus.FREE]: [TableStatus.OCCUPIED],
  [TableStatus.OCCUPIED]: [TableStatus.BILL_REQUESTED, TableStatus.FREE],
  [TableStatus.BILL_REQUESTED]: [TableStatus.FREE, TableStatus.OCCUPIED],
};

export class TableService {
  public static async listTables(scope: AuthScope, floor?: string) {
    const query: any = {
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    };

    if (floor && floor !== 'all') {
      query.floor = floor;
    }

    const cursor = TableModel.find(query).sort({ floor: 1, number: 1 });
    const { docs: tables } = await executeBoundedList(cursor, TableModel, query, {
      defaultLimit: 100,
    });

    return tables.map((t) => ({
      id: t._id.toString(),
      number: t.number,
      capacity: t.capacity,
      floor: t.floor,
      status: t.status,
      currentOrderId: t.currentOrderId?.toString(),
      updatedAt: t.updatedAt,
    }));
  }

  public static async getTableById(id: string, scope: AuthScope) {
    const table = await TableModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!table) {
      throw new AppError('Table not found in active branch', 404, 'TABLE_NOT_FOUND');
    }

    return {
      id: table._id.toString(),
      number: table.number,
      capacity: table.capacity,
      floor: table.floor,
      status: table.status,
      currentOrderId: table.currentOrderId?.toString(),
      updatedAt: table.updatedAt,
    };
  }

  public static async createTable(dto: CreateTableDTO, scope: AuthScope) {
    const existing = await TableModel.findOne({
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      number: dto.number.trim(),
    });

    if (existing) {
      throw new AppError(
        `Table '${dto.number}' already exists in this branch`,
        409,
        'TABLE_NUMBER_EXISTS'
      );
    }

    const table = await TableModel.create({
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      number: dto.number.trim(),
      capacity: dto.capacity,
      floor: dto.floor?.trim() || 'Main Floor',
      status: TableStatus.FREE,
    });

    return {
      id: table._id.toString(),
      number: table.number,
      capacity: table.capacity,
      floor: table.floor,
      status: table.status,
    };
  }

  public static async updateTable(id: string, dto: UpdateTableDTO, scope: AuthScope) {
    const table = await TableModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!table) {
      throw new AppError('Table not found in active branch', 404, 'TABLE_NOT_FOUND');
    }

    if (dto.number && dto.number.trim() !== table.number) {
      const existing = await TableModel.findOne({
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        number: dto.number.trim(),
        _id: { $ne: id },
      });
      if (existing) {
        throw new AppError(`Table number '${dto.number}' already in use`, 409, 'TABLE_NUMBER_EXISTS');
      }
      table.number = dto.number.trim();
    }

    if (dto.capacity !== undefined) table.capacity = dto.capacity;
    if (dto.floor) table.floor = dto.floor.trim();

    await table.save();

    return {
      id: table._id.toString(),
      number: table.number,
      capacity: table.capacity,
      floor: table.floor,
      status: table.status,
    };
  }

  /**
   * State Machine Validated Status Transition (FR-TBL-02)
   * Rule #6: Persist first, then emit the Socket.IO event.
   */
  public static async updateStatus(id: string, newStatus: TableStatus, scope: AuthScope) {
    const table = await TableModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!table) {
      throw new AppError('Table not found in active branch', 404, 'TABLE_NOT_FOUND');
    }

    // If attempting to transition to same status, return early
    if (table.status === newStatus) {
      return {
        id: table._id.toString(),
        number: table.number,
        status: table.status,
      };
    }

    // State machine transition validation
    const allowedTransitions = VALID_TABLE_TRANSITIONS[table.status as TableStatus] || [];
    if (!allowedTransitions.includes(newStatus)) {
      throw new AppError(
        `Invalid table state transition from '${table.status}' to '${newStatus}'`,
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }

    // 1. PERSIST FIRST
    table.status = newStatus;
    if (newStatus === TableStatus.FREE) {
      table.currentOrderId = undefined;
    }
    await table.save();

    const payload = {
      id: table._id.toString(),
      number: table.number,
      capacity: table.capacity,
      floor: table.floor,
      status: table.status,
      updatedAt: table.updatedAt,
    };

    // 2. EMIT SECOND to branch floor room
    emitToBranchRoom(
      scope.businessId,
      scope.activeBranchId,
      'floor',
      SocketEvents.TABLE_STATUS_CHANGED,
      payload
    );

    return payload;
  }

  public static async deleteTable(id: string, scope: AuthScope) {
    const table = await TableModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    });

    if (!table) {
      throw new AppError('Table not found in active branch', 404, 'TABLE_NOT_FOUND');
    }

    if (table.status !== TableStatus.FREE) {
      throw new AppError('Cannot delete a table that is currently occupied or has a pending bill', 400, 'TABLE_BUSY');
    }

    await TableModel.deleteOne({ _id: id });

    return { message: 'Table removed successfully' };
  }
}
