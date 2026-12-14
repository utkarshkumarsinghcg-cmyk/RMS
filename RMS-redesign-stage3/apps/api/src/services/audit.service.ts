import { ClientSession, Types } from 'mongoose';
import { AuditLogModel } from '../models/AuditLog.model';

export interface LogAuditOptions {
  businessId: string | Types.ObjectId;
  branchId?: string | Types.ObjectId;
  actorId: string | Types.ObjectId;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  reason: string;
  session?: ClientSession | null;
  throwOnError?: boolean;
}

export class AuditService {
  public static async logAction(options: LogAuditOptions) {
    const doc = {
      businessId: new Types.ObjectId(options.businessId),
      branchId: options.branchId ? new Types.ObjectId(options.branchId) : undefined,
      actorId: new Types.ObjectId(options.actorId),
      action: options.action,
      entityType: options.entityType,
      entityId: options.entityId,
      before: options.before,
      after: options.after,
      reason: options.reason,
    };

    try {
      if (options.session) {
        const [created] = await AuditLogModel.create([doc], { session: options.session });
        return created;
      }
      return await AuditLogModel.create(doc);
    } catch (err) {
      console.error('[AuditService] Failed to write audit log:', err);
      if (options.throwOnError || options.session) {
        throw err;
      }
    }
  }
}
