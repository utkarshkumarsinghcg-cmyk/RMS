import { Types } from 'mongoose';
import { NotificationModel, INotification } from '../../models/Notification.model';
import { AuthScope } from '@rms/types';
import { SocketEvents } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { emitToBranchRoom } from '../../realtime/socket';

const RETENTION_DAYS = 7;
/** A guest tapping "water" five times should create one history row, not five. */
const DEDUPE_WINDOW_MS = 60_000;

export interface ServiceRequestInput {
  businessId: string;
  branchId: string;
  kind: string;
  label: string;
  note?: string;
  tableId: string;
  tableNumber: string;
  floor?: string;
}

export class NotificationService {
  /**
   * Persist a guest service request so it survives a missed socket event. Called BEFORE the
   * realtime emit (database first, socket second). Repeats for the same table + kind within a
   * minute reuse the open row.
   */
  public static async recordServiceRequest(input: ServiceRequestInput) {
    const since = new Date(Date.now() - DEDUPE_WINDOW_MS);
    const existing = await NotificationModel.findOne({
      businessId: input.businessId,
      branchId: input.branchId,
      tableId: input.tableId,
      kind: input.kind,
      status: 'open',
      createdAt: { $gte: since },
    });
    if (existing) return existing;

    return NotificationModel.create({
      businessId: input.businessId,
      branchId: input.branchId,
      type: 'service_request',
      kind: input.kind,
      title: input.label,
      body: input.note,
      tableId: input.tableId,
      tableNumber: input.tableNumber,
      floor: input.floor,
      expiresAt: new Date(Date.now() + RETENTION_DAYS * 24 * 60 * 60 * 1000),
    });
  }

  public static async list(scope: AuthScope, query: { status: 'open' | 'acknowledged' | 'all'; limit: number }) {
    const filter: Record<string, unknown> = {
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    };
    if (query.status !== 'all') filter.status = query.status;

    const [items, openCount] = await Promise.all([
      NotificationModel.find(filter).sort({ createdAt: -1 }).limit(query.limit).lean(),
      NotificationModel.countDocuments({
        businessId: scope.businessId,
        branchId: scope.activeBranchId,
        status: 'open',
      }),
    ]);
    return { items: items.map((n) => this.format(n)), openCount };
  }

  /** Idempotent: acknowledging an already-acknowledged notification returns it unchanged. */
  public static async acknowledge(id: string, scope: AuthScope) {
    const updated = await NotificationModel.findOneAndUpdate(
      { _id: id, businessId: scope.businessId, branchId: scope.activeBranchId, status: 'open' },
      { $set: { status: 'acknowledged', acknowledgedBy: scope.userId, acknowledgedAt: new Date() } },
      { new: true }
    );

    if (updated) {
      const formatted = this.format(updated);
      emitToBranchRoom(scope.businessId, scope.activeBranchId, 'floor', SocketEvents.NOTIFICATION_ACKNOWLEDGED, formatted);
      return formatted;
    }

    const existing = await NotificationModel.findOne({
      _id: id,
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
    }).lean();
    if (!existing) throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
    return this.format(existing);
  }

  public static format(n: INotification | (Record<string, any> & { _id: Types.ObjectId })) {
    const doc = n as any;
    return {
      id: doc._id.toString(),
      type: doc.type,
      kind: doc.kind,
      title: doc.title,
      body: doc.body,
      tableId: doc.tableId?.toString(),
      tableNumber: doc.tableNumber,
      floor: doc.floor,
      status: doc.status,
      acknowledgedBy: doc.acknowledgedBy?.toString(),
      acknowledgedAt: doc.acknowledgedAt,
      createdAt: doc.createdAt,
    };
  }
}
