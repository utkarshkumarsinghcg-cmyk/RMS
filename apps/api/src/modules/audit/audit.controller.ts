import { Request, Response, NextFunction } from 'express';
import { AuditLogModel } from '../../models/AuditLog.model';
import { ApiResponse } from '@rms/types';
import { SystemRoles } from '@rms/constants';
import { AppError } from '../../utils/errors';

export class AuditController {
  public static async list(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const scope = req.authScope!;
      const queryParams = req.query as {
        branchId?: string;
        action?: string;
        entityType?: string;
        page?: number;
        limit?: number;
      };

      const filter: Record<string, unknown> = {
        businessId: scope.businessId,
      };

      if (queryParams.branchId) {
        if (
          scope.role !== SystemRoles.OWNER &&
          scope.role !== SystemRoles.PLATFORM_ADMIN &&
          !scope.branchIds.includes(queryParams.branchId)
        ) {
          throw new AppError('You are not assigned to view audit logs for this branch', 403, 'FORBIDDEN_BRANCH');
        }
        filter.branchId = queryParams.branchId;
      }

      if (queryParams.action) {
        filter.action = queryParams.action;
      }
      if (queryParams.entityType) {
        filter.entityType = queryParams.entityType;
      }

      const page = Number(queryParams.page) || 1;
      const limit = Number(queryParams.limit) || 50;
      const skip = (page - 1) * limit;

      const [logs, total] = await Promise.all([
        AuditLogModel.find(filter)
          .populate('actorId', 'name email')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        AuditLogModel.countDocuments(filter),
      ]);

      res.status(200).json({
        success: true,
        data: {
          items: logs.map((l: any) => ({
            id: l._id.toString(),
            businessId: l.businessId?.toString(),
            branchId: l.branchId?.toString(),
            actor: l.actorId
              ? {
                  id: l.actorId._id?.toString?.() || l.actorId.toString(),
                  name: l.actorId.name,
                  email: l.actorId.email,
                }
              : null,
            action: l.action,
            entityType: l.entityType,
            entityId: l.entityId,
            before: l.before,
            after: l.after,
            reason: l.reason,
            createdAt: l.createdAt,
          })),
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
          },
        },
      });
    } catch (err) {
      next(err);
    }
  }
}
