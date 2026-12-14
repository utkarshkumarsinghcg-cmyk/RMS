import { MembershipModel } from '../../models/Membership.model';
import { UserModel } from '../../models/User.model';
import { BranchModel } from '../../models/Branch.model';
import { BusinessModel } from '../../models/Business.model';
import { EmailService, staffInviteEmail } from '../../services/email.service';
import { Attendance } from '../../models/Attendance.model';
import { AuthScope } from '@rms/types';
import { SystemRole, SystemRoles } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { AuditService } from '../../services/audit.service';
import { env } from '../../config/env';
import { executeBoundedList } from '../../utils/pagination';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

export interface InviteStaffDTO {
  email: string;
  name: string;
  phone?: string;
  role: SystemRole;
  assignedBranchIds: string[];
  initialPassword?: string;
}

export interface UpdateStaffRoleDTO {
  role: SystemRole;
  assignedBranchIds?: string[];
  reason: string;
}

export class StaffService {
  private static assertCanManageTargetRole(targetRole: SystemRole, actorScope: AuthScope) {
    if (targetRole === SystemRoles.PLATFORM_ADMIN) {
      throw new AppError('Platform admin role cannot be assigned through business staff APIs', 403, 'FORBIDDEN_ROLE_ESCALATION');
    }
    if (
      targetRole === SystemRoles.OWNER &&
      actorScope.role !== SystemRoles.OWNER &&
      actorScope.role !== SystemRoles.PLATFORM_ADMIN
    ) {
      throw new AppError('Only business owners can invite or assign the owner role', 403, 'FORBIDDEN_ROLE_ESCALATION');
    }
  }

  public static async listStaff(scope: AuthScope) {
    // Tenant isolation: strictly query by scope.businessId (and branch scope for non-owners)
    const query: Record<string, unknown> = {
      businessId: scope.businessId,
      status: { $ne: 'suspended' },
    };
    if (scope.role !== SystemRoles.OWNER && scope.role !== SystemRoles.PLATFORM_ADMIN) {
      query.assignedBranchIds = { $in: scope.branchIds };
    }

    const cursor = MembershipModel.find(query)
      .populate('userId', 'email name phone isActive')
      .populate('assignedBranchIds', 'name code')
      .sort({ createdAt: -1 });
    const { docs: memberships } = await executeBoundedList(cursor, MembershipModel, query, {
      defaultLimit: 100,
    });

    return memberships.map((m: any) => ({
      id: m._id.toString(),
      user: {
        id: m.userId?._id?.toString(),
        email: m.userId?.email,
        name: m.userId?.name,
        phone: m.userId?.phone,
      },
      role: m.role,
      assignedBranches: (m.assignedBranchIds || []).map((b: any) => ({
        id: b._id?.toString(),
        name: b.name,
        code: b.code,
      })),
      status: m.status,
      createdAt: m.createdAt,
    }));
  }

  public static async inviteStaff(dto: InviteStaffDTO, scope: AuthScope) {
    StaffService.assertCanManageTargetRole(dto.role, scope);

    if (scope.role !== SystemRoles.OWNER && scope.role !== SystemRoles.PLATFORM_ADMIN) {
      const outsideBranch = dto.assignedBranchIds.some((id) => !scope.branchIds.includes(id));
      if (outsideBranch) {
        throw new AppError('You can only invite staff to branches assigned to you', 403, 'FORBIDDEN_BRANCH');
      }
    }

    // 1. Verify assigned branches belong to this business (cross-tenant safety)
    const validBranches = await BranchModel.find({
      _id: { $in: dto.assignedBranchIds },
      businessId: scope.businessId,
    });

    if (validBranches.length !== dto.assignedBranchIds.length) {
      throw new AppError('One or more branch IDs are invalid or belong to another business', 400, 'INVALID_BRANCHES');
    }

    // 2. Find or create user (either with inviter-chosen password or high-entropy locked hash + invite token)
    let user = await UserModel.findOne({ email: dto.email.toLowerCase() });
    let isNewInvitedUser = false;
    let inviteUrl: string | undefined;
    if (!user) {
      const salt = await bcrypt.genSalt(10);
      if (dto.initialPassword) {
        const passwordHash = await bcrypt.hash(dto.initialPassword, salt);
        user = await UserModel.create({
          email: dto.email.toLowerCase(),
          passwordHash,
          name: dto.name,
          phone: dto.phone,
        });
      } else {
        const lockedPassword = crypto.randomBytes(32).toString('hex');
        const passwordHash = await bcrypt.hash(lockedPassword, salt);
        const inviteToken = crypto.randomBytes(32).toString('hex');
        const inviteTokenHash = crypto.createHash('sha256').update(inviteToken).digest('hex');

        user = await UserModel.create({
          email: dto.email.toLowerCase(),
          passwordHash,
          name: dto.name,
          phone: dto.phone,
          inviteTokenHash,
          inviteExpires: new Date(Date.now() + 72 * 60 * 60 * 1000),
        });
        isNewInvitedUser = true;

        const base = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
        inviteUrl = `${base}/accept-invite?token=${inviteToken}`;
        if (env.NODE_ENV !== 'production') {
          console.info(`[staff] Invite generated for ${user.email}`);
        }
      }
    } else if (user.isActive === false) {
      throw new AppError('User account is deactivated and cannot be invited', 400, 'USER_DEACTIVATED');
    }

    // 3. Check existing membership in this business (reactivate cleanly if previously suspended)
    const existingMembership = await MembershipModel.findOne({
      userId: user._id,
      businessId: scope.businessId,
    });

    if (existingMembership && existingMembership.status !== 'suspended') {
      throw new AppError('User is already a staff member in this business', 409, 'STAFF_ALREADY_EXISTS');
    }

    // 4. Create or reactivate membership ('invited' until new user sets password via accept-invite)
    let membership;
    if (existingMembership) {
      existingMembership.role = dto.role;
      existingMembership.assignedBranchIds = dto.assignedBranchIds as any;
      existingMembership.status = isNewInvitedUser || user.inviteTokenHash ? 'invited' : 'active';
      membership = await existingMembership.save();
    } else {
      membership = await MembershipModel.create({
        userId: user._id,
        businessId: scope.businessId,
        role: dto.role,
        assignedBranchIds: dto.assignedBranchIds,
        status: isNewInvitedUser ? 'invited' : 'active',
      });
    }

    // 5. Write audit log
    await AuditService.logAction({
      businessId: scope.businessId,
      actorId: scope.userId,
      action: existingMembership ? 'staff.reinvite' : 'staff.invite',
      entityType: 'membership',
      entityId: membership._id.toString(),
      after: { email: user.email, role: dto.role, assignedBranchIds: dto.assignedBranchIds },
      reason: existingMembership
        ? `Re-invited suspended staff member (${dto.role})`
        : `Invited new staff member (${dto.role})`,
    });

    // Email the invite link in the background. The link is still returned in the response so a
    // manager can share it by hand when no mail transport is configured.
    if (inviteUrl) {
      const to = user.email;
      const link = inviteUrl;
      const inviteeName = user.name;
      const role = membership.role;
      const businessId = scope.businessId;
      void (async () => {
        const business = (await BusinessModel.findById(businessId).select('name').lean()) as { name?: string } | null;
        await EmailService.send(
          staffInviteEmail(to, { name: inviteeName, businessName: business?.name || 'your team', role, link })
        );
      })().catch(() => undefined);
    }

    return {
      id: membership._id.toString(),
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      role: membership.role,
      assignedBranchIds: membership.assignedBranchIds,
      status: membership.status,
      ...(inviteUrl ? { inviteUrl } : {}),
    };
  }

  public static async updateStaffRole(membershipId: string, dto: UpdateStaffRoleDTO, scope: AuthScope) {
    // Cross-tenant check: must match scope.businessId
    const membership = await MembershipModel.findOne({
      _id: membershipId,
      businessId: scope.businessId,
    });

    if (!membership) {
      throw new AppError('Staff membership not found in this business', 404, 'STAFF_NOT_FOUND');
    }

    StaffService.assertCanManageTargetRole(dto.role, scope);

    if (
      membership.role === SystemRoles.OWNER &&
      scope.role !== SystemRoles.OWNER &&
      scope.role !== SystemRoles.PLATFORM_ADMIN
    ) {
      throw new AppError('Only business owners can modify an owner membership', 403, 'FORBIDDEN_ROLE_ESCALATION');
    }

    if (membership.userId?.toString() === scope.userId && dto.role !== membership.role) {
      throw new AppError('You cannot change your own role', 400, 'CANNOT_DEMOTE_SELF');
    }

    if (membership.role === SystemRoles.OWNER && dto.role !== SystemRoles.OWNER) {
      const activeOwners = await MembershipModel.countDocuments({
        businessId: scope.businessId,
        role: SystemRoles.OWNER,
        status: 'active',
      });
      if (activeOwners <= 1) {
        throw new AppError('Business must have at least one active owner', 400, 'SOLE_OWNER_REQUIRED');
      }
    }

    const before = {
      role: membership.role,
      assignedBranchIds: membership.assignedBranchIds,
    };

    membership.role = dto.role;
    if (dto.assignedBranchIds) {
      if (scope.role !== SystemRoles.OWNER && scope.role !== SystemRoles.PLATFORM_ADMIN) {
        const outsideBranch = dto.assignedBranchIds.some((id) => !scope.branchIds.includes(id));
        if (outsideBranch) {
          throw new AppError('You can only assign staff to your own branches', 403, 'FORBIDDEN_BRANCH');
        }
      }
      // Validate branches belong to this business
      const validBranches = await BranchModel.find({
        _id: { $in: dto.assignedBranchIds },
        businessId: scope.businessId,
      });

      if (validBranches.length !== dto.assignedBranchIds.length) {
        throw new AppError('One or more branch IDs do not belong to this business', 400, 'INVALID_BRANCHES');
      }
      membership.assignedBranchIds = dto.assignedBranchIds as any;
    }

    await membership.save();
    if (membership.userId) {
      await UserModel.updateOne({ _id: membership.userId }, { $inc: { tokenVersion: 1 } });
    }

    // Sensitive action: Write audit log with before/after and actor (Rule #8)
    await AuditService.logAction({
      businessId: scope.businessId,
      actorId: scope.userId,
      action: 'staff.role_change',
      entityType: 'membership',
      entityId: membership._id.toString(),
      before,
      after: {
        role: membership.role,
        assignedBranchIds: membership.assignedBranchIds,
      },
      reason: dto.reason,
    });

    return {
      id: membership._id.toString(),
      role: membership.role,
      assignedBranchIds: membership.assignedBranchIds,
      status: membership.status,
    };
  }

  public static async removeStaff(membershipId: string, scope: AuthScope) {
    const membership = await MembershipModel.findOne({
      _id: membershipId,
      businessId: scope.businessId,
    });

    if (!membership) {
      throw new AppError('Staff membership not found', 404, 'STAFF_NOT_FOUND');
    }

    if (membership.userId?.toString() === scope.userId) {
      throw new AppError('You cannot suspend your own account', 400, 'CANNOT_REMOVE_SELF');
    }

    if (
      membership.role === SystemRoles.OWNER &&
      scope.role !== SystemRoles.OWNER &&
      scope.role !== SystemRoles.PLATFORM_ADMIN
    ) {
      throw new AppError('Only business owners can suspend an owner membership', 403, 'FORBIDDEN_ROLE_ESCALATION');
    }

    if (membership.role === SystemRoles.OWNER) {
      const activeOwners = await MembershipModel.countDocuments({
        businessId: scope.businessId,
        role: SystemRoles.OWNER,
        status: 'active',
      });
      if (activeOwners <= 1) {
        throw new AppError('Cannot suspend the sole active owner of the business', 400, 'SOLE_OWNER_REQUIRED');
      }
    }

    // Do not hard delete: mark suspended & revoke active tokens
    membership.status = 'suspended';
    await membership.save();
    if (membership.userId) {
      await UserModel.updateOne({ _id: membership.userId }, { $inc: { tokenVersion: 1 } });
    }

    await AuditService.logAction({
      businessId: scope.businessId,
      actorId: scope.userId,
      action: 'staff.remove',
      entityType: 'membership',
      entityId: membership._id.toString(),
      reason: 'Staff membership suspended by manager/owner',
    });

    return { message: 'Staff member suspended successfully' };
  }

  public static async checkIn(data: any, scope: AuthScope) {
    const targetBranchId = data.branchId || scope.activeBranchId;
    if (!targetBranchId) {
      throw new AppError('Active branch is required for attendance check-in', 400, 'BRANCH_REQUIRED');
    }

    if (
      scope.role !== SystemRoles.OWNER &&
      scope.role !== SystemRoles.PLATFORM_ADMIN &&
      !scope.branchIds.includes(targetBranchId)
    ) {
      throw new AppError('You cannot check in to an unassigned branch', 403, 'FORBIDDEN_BRANCH');
    }

    const [user, branch] = await Promise.all([
      UserModel.findById(scope.userId).select('name email'),
      BranchModel.findOne({ _id: targetBranchId, businessId: scope.businessId, isActive: true }),
    ]);

    if (!user) {
      throw new AppError('Authenticated staff user not found', 404, 'USER_NOT_FOUND');
    }
    if (!branch) {
      throw new AppError('Branch not found in this business', 404, 'BRANCH_NOT_FOUND');
    }

    const record = await Attendance.create({
      businessId: scope.businessId,
      branchId: branch._id,
      branchName: branch.name,
      staffId: user._id,
      staffName: user.name,
      staffEmail: user.email,
      staffRole: scope.role,
      photoUrl: data.photoUrl || '',
      location: data.location,
      punchInTime: new Date(),
      status: 'ON_DUTY',
      notes: data.notes,
    });
    return record;
  }

  public static async listAttendance(scope: AuthScope, branchId?: string) {
    const query: Record<string, unknown> = {
      businessId: scope.businessId,
    };

    if (branchId) {
      if (
        scope.role !== SystemRoles.OWNER &&
        scope.role !== SystemRoles.PLATFORM_ADMIN &&
        !scope.branchIds.includes(branchId)
      ) {
        throw new AppError('You cannot view attendance for an unassigned branch', 403, 'FORBIDDEN_BRANCH');
      }
      query.branchId = branchId;
    } else if (scope.role !== SystemRoles.OWNER && scope.role !== SystemRoles.PLATFORM_ADMIN) {
      query.branchId = { $in: scope.branchIds };
    }

    const records = await Attendance.find(query)
      .sort({ punchInTime: -1 })
      .limit(100);
    return records;
  }
}
