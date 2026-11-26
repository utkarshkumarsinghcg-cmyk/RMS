import { Types } from 'mongoose';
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
}

export class AuditService {
  public static async logAction(options: LogAuditOptions) {
    try {
      return await AuditLogModel.create({
        businessId: new Types.ObjectId(options.businessId),
        branchId: options.branchId ? new Types.ObjectId(options.branchId) : undefined,
        actorId: new Types.ObjectId(options.actorId),
        action: options.action,
        entityType: options.entityType,
        entityId: options.entityId,
        before: options.before,
        after: options.after,
        reason: options.reason,
      });
    } catch (err) {
      console.error('[AuditService] Failed to write audit log:', err);
    }
  }
}
