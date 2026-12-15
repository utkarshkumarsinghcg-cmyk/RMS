import { BranchModel } from '../../models/Branch.model';
import { MembershipModel } from '../../models/Membership.model';
import { UserModel } from '../../models/User.model';
import { AuthScope } from '@rms/types';
import { SystemRoles } from '@rms/constants';
import { AppError } from '../../utils/errors';
import { generateAccessToken, generateRefreshToken } from '../../utils/token';
import { executeBoundedList } from '../../utils/pagination';

export interface CreateBranchDTO {
  name: string;
  code: string;
  address: string;
  phone: string;
}

export interface UpdateBranchDTO {
  name?: string;
  code?: string;
  address?: string;
  phone?: string;
  isActive?: boolean;
}

export class BranchService {
  public static async listBranches(scope: AuthScope) {
    // Tenant isolation: always query by scope.businessId
    const query: any = { businessId: scope.businessId, isActive: true };

    // If staff role is scoped to specific assigned branches
    if (scope.role !== SystemRoles.OWNER && scope.role !== SystemRoles.PLATFORM_ADMIN) {
      query._id = { $in: scope.branchIds };
    }

    const cursor = BranchModel.find(query).sort({ createdAt: 1 });
    const { docs: branches } = await executeBoundedList(cursor, BranchModel, query, {
      defaultLimit: 100,
    });
    return branches.map((b) => ({
      id: b._id.toString(),
      name: b.name,
      code: b.code,
      address: b.address,
      phone: b.phone,
      isActive: b.isActive,
    }));
  }

  public static async getBranchById(id: string, scope: AuthScope) {
    // Cross-tenant protection: must match scope.businessId
    if (
      scope.role !== SystemRoles.OWNER &&
      scope.role !== SystemRoles.PLATFORM_ADMIN &&
      !scope.branchIds.includes(id)
    ) {
      throw new AppError('You are not assigned to this branch', 403, 'FORBIDDEN_BRANCH');
    }

    const branch = await BranchModel.findOne({ _id: id, businessId: scope.businessId });
    if (!branch) {
      throw new AppError('Branch not found in this business', 404, 'BRANCH_NOT_FOUND');
    }

    return {
      id: branch._id.toString(),
      name: branch.name,
      code: branch.code,
      address: branch.address,
      phone: branch.phone,
      isActive: branch.isActive,
    };
  }

  public static async createBranch(dto: CreateBranchDTO, scope: AuthScope) {
    // Verify code uniqueness within this business
    const existing = await BranchModel.findOne({
      businessId: scope.businessId,
      code: dto.code.toUpperCase(),
    });

    if (existing) {
      throw new AppError(`Branch code '${dto.code}' already exists in this business`, 409, 'BRANCH_CODE_EXISTS');
    }

    const branch = await BranchModel.create({
      businessId: scope.businessId,
      name: dto.name,
      code: dto.code.toUpperCase(),
      address: dto.address,
      phone: dto.phone,
      isActive: true,
    });

    // Ensure existing active owners immediately receive access to newly created branches
    await MembershipModel.updateMany(
      {
        businessId: scope.businessId,
        role: SystemRoles.OWNER,
        status: 'active',
      },
      { $addToSet: { assignedBranchIds: branch._id } }
    );

    return {
      id: branch._id.toString(),
      name: branch.name,
      code: branch.code,
      address: branch.address,
      phone: branch.phone,
      isActive: branch.isActive,
    };
  }

  public static async updateBranch(id: string, dto: UpdateBranchDTO, scope: AuthScope) {
    // Cross-tenant check: scope.businessId is mandatory
    const branch = await BranchModel.findOne({ _id: id, businessId: scope.businessId });
    if (!branch) {
      throw new AppError('Branch not found in this business', 404, 'BRANCH_NOT_FOUND');
    }

    if (dto.name) branch.name = dto.name;
    if (dto.code) branch.code = dto.code.toUpperCase();
    if (dto.address) branch.address = dto.address;
    if (dto.phone) branch.phone = dto.phone;
    if (dto.isActive !== undefined) branch.isActive = dto.isActive;

    await branch.save();

    return {
      id: branch._id.toString(),
      name: branch.name,
      code: branch.code,
      address: branch.address,
      phone: branch.phone,
      isActive: branch.isActive,
    };
  }

  public static async switchActiveBranch(branchId: string, scope: AuthScope) {
    // 1. Verify branch belongs to active business
    const branch = await BranchModel.findOne({
      _id: branchId,
      businessId: scope.businessId,
      isActive: true,
    });

    if (!branch) {
      throw new AppError('Branch not found or inactive', 404, 'BRANCH_NOT_FOUND');
    }

    // 2. Verify user has authorization for this branch
    if (
      scope.role !== SystemRoles.OWNER &&
      scope.role !== SystemRoles.PLATFORM_ADMIN &&
      !scope.branchIds.includes(branchId)
    ) {
      throw new AppError('You are not assigned to this branch', 403, 'FORBIDDEN_BRANCH');
    }

    const user = await UserModel.findById(scope.userId).select('tokenVersion isActive');
    if (!user || user.isActive === false) {
      throw new AppError('Account is suspended or inactive', 403, 'ACCOUNT_INACTIVE');
    }
    const tokenVersion = user.tokenVersion ?? 0;

    // 3. Issue updated tokens with new activeBranchId
    const accessToken = generateAccessToken({
      userId: scope.userId,
      businessId: scope.businessId,
      activeBranchId: branchId,
      role: scope.role,
      tokenVersion,
    });

    const refreshToken = generateRefreshToken({
      userId: scope.userId,
      tokenVersion,
      activeBranchId: branchId,
    });

    return {
      activeBranch: {
        id: branch._id.toString(),
        name: branch.name,
        code: branch.code,
      },
      accessToken,
      refreshToken,
    };
  }
}
