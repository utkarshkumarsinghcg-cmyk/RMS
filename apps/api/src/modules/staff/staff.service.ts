import { MembershipModel } from '../../models/Membership.model';
import { UserModel } from '../../models/User.model';
import { BranchModel } from '../../models/Branch.model';
import { Attendance } from '../../models/Attendance.model';
import { AuthScope } from '@rms/types';
import { SystemRole } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { AuditService } from '../../services/audit.service';
import bcrypt from 'bcryptjs';

export interface InviteStaffDTO {
  email: string;
  name: string;
  phone?: string;
  role: SystemRole;
  assignedBranchIds: string[];
}

export interface UpdateStaffRoleDTO {
  role: SystemRole;
  assignedBranchIds?: string[];
  reason: string;
}

export class StaffService {
  public static async listStaff(scope: AuthScope) {
    // Tenant isolation: strictly query by scope.businessId
    const memberships = await MembershipModel.find({
      businessId: scope.businessId,
      status: { $ne: 'suspended' },
    })
      .populate('userId', 'email name phone isActive')
      .populate('assignedBranchIds', 'name code')
      .sort({ createdAt: -1 });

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
    // 1. Verify assigned branches belong to this business (cross-tenant safety)
    const validBranches = await BranchModel.find({
      _id: { $in: dto.assignedBranchIds },
      businessId: scope.businessId,
    });

    if (validBranches.length !== dto.assignedBranchIds.length) {
      throw new AppError('One or more branch IDs are invalid or belong to another business', 400, 'INVALID_BRANCHES');
    }

    // 2. Find or create user
    let user = await UserModel.findOne({ email: dto.email.toLowerCase() });
    if (!user) {
      const defaultPassword = 'TempPassword123!';
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(defaultPassword, salt);

      user = await UserModel.create({
        email: dto.email.toLowerCase(),
        passwordHash,
        name: dto.name,
        phone: dto.phone,
      });
    }

    // 3. Check existing membership in this business
    const existingMembership = await MembershipModel.findOne({
      userId: user._id,
      businessId: scope.businessId,
    });

    if (existingMembership) {
      throw new AppError('User is already a staff member in this business', 409, 'STAFF_ALREADY_EXISTS');
    }

    // 4. Create membership
    const membership = await MembershipModel.create({
      userId: user._id,
      businessId: scope.businessId,
      role: dto.role,
      assignedBranchIds: dto.assignedBranchIds,
      status: 'active',
    });

    // 5. Write audit log
    await AuditService.logAction({
      businessId: scope.businessId,
      actorId: scope.userId,
      action: 'staff.invite',
      entityType: 'membership',
      entityId: membership._id.toString(),
      after: { email: user.email, role: dto.role, assignedBranchIds: dto.assignedBranchIds },
      reason: `Invited new staff member (${dto.role})`,
    });

    return {
      id: membership._id.toString(),
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      role: membership.role,
      assignedBranchIds: membership.assignedBranchIds,
      status: membership.status,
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

    const before = {
      role: membership.role,
      assignedBranchIds: membership.assignedBranchIds,
    };

    membership.role = dto.role;
    if (dto.assignedBranchIds) {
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

    // Do not hard delete: mark suspended
    membership.status = 'suspended';
    await membership.save();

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

  public static async checkIn(data: any, scope?: AuthScope) {
    const record = await Attendance.create({
      staffId: scope?.userId || data.staffId || 'staff-1',
      staffName: data.staffName || 'Sara Connor',
      staffEmail: data.staffEmail || 'waiter@rms.com',
      staffRole: data.staffRole || 'waiter',
      branchId: scope?.activeBranchId || data.branchId || 'main-branch',
      branchName: data.branchName || 'Downtown Bistro',
      photoUrl: data.photoUrl || '',
      location: data.location || {
        address: '42 Gourmet Way, Floor 1 (Downtown Bistro)',
        latitude: 19.076,
        longitude: 72.8777,
      },
      punchInTime: new Date(),
      status: 'ON_DUTY',
      notes: data.notes,
    });
    return record;
  }

  public static async listAttendance(_scope?: AuthScope) {
    const records = await Attendance.find()
      .sort({ punchInTime: -1 })
      .limit(50);
    return records;
  }
}
