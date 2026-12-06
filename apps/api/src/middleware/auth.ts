import { Request, Response, NextFunction } from 'express';
import { AuthScope } from '@rms/types';
import { Permission, DefaultRolePermissions } from '@rms/constants';
import { verifyAccessToken } from '../utils/token';
import { AppError } from '../utils/errors';
import { MembershipModel } from '../models/Membership.model';
import { UserModel } from '../models/User.model';

// Extend Express Request
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Express type augmentation requires namespace merging.
  namespace Express {
    interface Request {
      authScope?: AuthScope;
    }
  }
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let token: string | undefined;

    // 1. Try Bearer header
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    } else if (req.cookies && req.cookies.access_token) {
      // 2. Try httpOnly cookie
      token = req.cookies.access_token;
    }

    if (!token) {
      throw new AppError('Authentication token required', 401, 'UNAUTHENTICATED');
    }

    const payload = verifyAccessToken(token);

    // Verify user is still active and token has not been revoked
    const user = await UserModel.findById(payload.userId);
    if (!user || !user.isActive) {
      throw new AppError('User account is inactive or not found', 401, 'INACTIVE_USER');
    }

    if ((payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      throw new AppError('Session has been revoked. Please sign in again.', 401, 'TOKEN_REVOKED');
    }

    // Resolve membership
    const membershipQuery: any = { userId: user._id, status: 'active' };
    if (payload.businessId) {
      membershipQuery.businessId = payload.businessId;
    }

    const membership = await MembershipModel.findOne(membershipQuery);
    if (!membership) {
      throw new AppError('No active tenant membership found', 403, 'FORBIDDEN_TENANT');
    }

    const branchIds = membership.assignedBranchIds.map((b: any) => b.toString());
    const headerBranchId = req.headers['x-branch-id'] as string;
    const requestedBranchId = (headerBranchId && branchIds.includes(headerBranchId)) ? headerBranchId : payload.activeBranchId;
    const activeBranchId = (requestedBranchId && branchIds.includes(requestedBranchId)) ? requestedBranchId : (branchIds[0] || '');
    const permissions: Permission[] =
      DefaultRolePermissions[membership.role as keyof typeof DefaultRolePermissions] || [];

    // Attach strictly derived verified scope object
    req.authScope = {
      userId: user._id.toString(),
      businessId: membership.businessId.toString(),
      branchIds,
      activeBranchId,
      role: membership.role,
      permissions,
    };

    next();
  } catch (err: any) {
    if (err instanceof AppError) {
      next(err);
    } else {
      next(new AppError('Invalid or expired authentication token', 401, 'INVALID_TOKEN', err.message));
    }
  }
}

export function requirePermission(permission: Permission) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.authScope) {
      return next(new AppError('Authentication required', 401, 'UNAUTHENTICATED'));
    }

    if (!req.authScope.permissions.includes(permission)) {
      return next(
        new AppError(
          `Forbidden: Insufficient permissions for action [${permission}]`,
          403,
          'FORBIDDEN'
        )
      );
    }

    next();
  };
}
