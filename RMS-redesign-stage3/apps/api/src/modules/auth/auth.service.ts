import { EmailService, passwordResetEmail } from '../../services/email.service';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { UserModel } from '../../models/User.model';
import { BusinessModel } from '../../models/Business.model';
import { BranchModel } from '../../models/Branch.model';
import { MembershipModel } from '../../models/Membership.model';
import {
  SystemRoles,
  DefaultRolePermissions,
  Permission,
  RestaurantUsageType,
  RestaurantUsagePresets,
} from '@rms/constants';
import { AuthScope } from '@rms/types';
import { AppError } from '../../utils/errors';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../../utils/token';
import { env } from '../../config/env';

function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export interface RegisterDTO {
  email: string;
  password: string;
  name: string;
  phone?: string;
  businessName?: string;
  usageType?: RestaurantUsageType;
  currency?: string;
  timezone?: string;
  tagline?: string;
  branchName?: string;
  branchAddress?: string;
  branchPhone?: string;
}

export interface LoginDTO {
  email: string;
  password: string;
}

export interface AuthResult {
  user: {
    id: string;
    email: string;
    name: string;
    phone?: string;
  };
  scope: AuthScope;
  tokens: {
    accessToken: string;
    refreshToken: string;
  };
}

export class AuthService {
  public static async register(dto: RegisterDTO): Promise<AuthResult> {
    const existing = await UserModel.findOne({ email: dto.email.toLowerCase() });
    if (existing) {
      throw new AppError('Email address already registered', 409, 'EMAIL_EXISTS');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(dto.password, salt);

    // 1. Create User
    const user = await UserModel.create({
      email: dto.email.toLowerCase(),
      passwordHash,
      name: dto.name,
      phone: dto.phone,
    });

    const usageType: RestaurantUsageType = dto.usageType || RestaurantUsageType.DINE_IN;
    const preset = RestaurantUsagePresets[usageType] || RestaurantUsagePresets[RestaurantUsageType.DINE_IN];

    // 2. Create Business Profile configured for the tenant's usage preset
    const business = await BusinessModel.create({
      name: dto.businessName || `${dto.name}'s Restaurant`,
      usageType,
      currency: dto.currency || 'INR',
      timezone: dto.timezone || 'Asia/Kolkata',
      modules: preset.modules,
      features: preset.features,
      kitchenStations: preset.kitchenStations,
      branding: {
        tagline: dto.tagline || preset.label,
        primaryColor: '#4f46e5',
        receiptFooter: 'Thank you for dining with us!',
      },
    });

    // 3. Create Default Main Branch
    const branchName = dto.branchName?.trim() || 'Main Branch';
    const rawCode = branchName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'MAIN';
    const branch = await BranchModel.create({
      businessId: business._id,
      name: branchName,
      code: rawCode,
      address: dto.branchAddress?.trim() || 'Central Floor, Main Road',
      phone: dto.branchPhone?.trim() || dto.phone || '0000000000',
    });

    // 4. Create Membership as Owner
    await MembershipModel.create({
      userId: user._id,
      businessId: business._id,
      role: SystemRoles.OWNER,
      assignedBranchIds: [branch._id],
      status: 'active',
    });

    const permissions = DefaultRolePermissions[SystemRoles.OWNER];

    const scope: AuthScope = {
      userId: user._id.toString(),
      businessId: business._id.toString(),
      branchIds: [branch._id.toString()],
      activeBranchId: branch._id.toString(),
      role: SystemRoles.OWNER,
      permissions,
    };

    const tokenVersion = user.tokenVersion ?? 0;
    const accessToken = generateAccessToken({
      userId: scope.userId,
      businessId: scope.businessId,
      activeBranchId: scope.activeBranchId,
      role: scope.role,
      tokenVersion,
    });

    const refreshToken = generateRefreshToken({
      userId: scope.userId,
      tokenVersion,
      activeBranchId: scope.activeBranchId,
    });

    return {
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        phone: user.phone,
      },
      scope,
      tokens: {
        accessToken,
        refreshToken,
      },
    };
  }

  public static async login(dto: LoginDTO): Promise<AuthResult> {
    const user = await UserModel.findOne({ email: dto.email.toLowerCase() });
    if (!user) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }
    if (user.isActive === false) {
      throw new AppError('Account is suspended or inactive', 403, 'ACCOUNT_INACTIVE');
    }

    const isMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatch) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    // Resolve active membership
    const membership = await MembershipModel.findOne({
      userId: user._id,
      status: 'active',
    });

    if (!membership) {
      throw new AppError('No active business membership found for this account', 403, 'NO_MEMBERSHIP');
    }

    const branchIds = membership.assignedBranchIds.map((b: any) => b.toString());
    const activeBranchId = branchIds[0] || '';
    const permissions: Permission[] =
      DefaultRolePermissions[membership.role as keyof typeof DefaultRolePermissions] || [];

    const scope: AuthScope = {
      userId: user._id.toString(),
      businessId: membership.businessId.toString(),
      branchIds,
      activeBranchId,
      role: membership.role,
      permissions,
    };

    const tokenVersion = user.tokenVersion ?? 0;
    const accessToken = generateAccessToken({
      userId: scope.userId,
      businessId: scope.businessId,
      activeBranchId: scope.activeBranchId,
      role: scope.role,
      tokenVersion,
    });

    const refreshToken = generateRefreshToken({
      userId: scope.userId,
      tokenVersion,
      activeBranchId: scope.activeBranchId,
    });

    return {
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        phone: user.phone,
      },
      scope,
      tokens: {
        accessToken,
        refreshToken,
      },
    };
  }

  public static async refreshToken(token: string): Promise<{ accessToken: string; refreshToken: string }> {
    if (!token) {
      throw new AppError('Refresh token is required', 401, 'INVALID_TOKEN');
    }
    try {
      const decoded = verifyRefreshToken(token);
      const user = await UserModel.findById(decoded.userId);
      if (!user) {
        throw new AppError('User no longer exists', 401, 'USER_NOT_FOUND');
      }
      if (user.isActive === false) {
        throw new AppError('Account is suspended or inactive', 403, 'ACCOUNT_INACTIVE');
      }
      if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
        throw new AppError('Session has been revoked', 401, 'TOKEN_REVOKED');
      }

      let branchBusinessId: string | undefined;
      if (decoded.activeBranchId) {
        const activeBranch = await BranchModel.findById(decoded.activeBranchId).select('businessId');
        if (activeBranch?.businessId) {
          branchBusinessId = activeBranch.businessId.toString();
        }
      }

      const membership = await MembershipModel.findOne({
        userId: user._id,
        status: 'active',
        ...(branchBusinessId ? { businessId: branchBusinessId } : {}),
      });

      if (!membership) {
        throw new AppError('No active membership found', 403, 'NO_MEMBERSHIP');
      }

      const branchIds = membership.assignedBranchIds.map((b: any) => b.toString());
      const activeBranchId =
        decoded.activeBranchId && branchIds.includes(decoded.activeBranchId)
          ? decoded.activeBranchId
          : branchIds[0] || '';
      const tokenVersion = user.tokenVersion ?? 0;

      const accessToken = generateAccessToken({
        userId: user._id.toString(),
        businessId: membership.businessId.toString(),
        activeBranchId,
        role: membership.role,
        tokenVersion,
      });

      const refreshToken = generateRefreshToken({
        userId: user._id.toString(),
        tokenVersion,
        activeBranchId,
      });

      return { accessToken, refreshToken };
    } catch (err: any) {
      if (err instanceof AppError) {
        throw err;
      }
      throw new AppError('Invalid or expired refresh token', 401, 'INVALID_TOKEN', err.message);
    }
  }

  public static async getMe(scope: AuthScope) {
    const user = await UserModel.findById(scope.userId).select('-passwordHash');
    if (!user) {
      throw new AppError('User not found', 404, 'NOT_FOUND');
    }

    const business = await BusinessModel.findById(scope.businessId);
    const branchQuery: any = { businessId: scope.businessId, isActive: true };
    if (scope.role !== SystemRoles.OWNER && scope.role !== SystemRoles.PLATFORM_ADMIN) {
      branchQuery._id = { $in: scope.branchIds };
    }
    const branches = await BranchModel.find(branchQuery);

    return {
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        phone: user.phone,
      },
      scope,
      business: business ? {
        id: business._id.toString(),
        name: business.name,
        usageType: business.usageType,
        currency: business.currency,
        timezone: business.timezone,
        taxSettings: business.taxSettings,
        modules: business.modules,
        branding: business.branding,
        features: business.features,
        kitchenStations: business.kitchenStations,
      } : null,
      branches: branches.map((b) => ({
        id: b._id.toString(),
        name: b.name,
        code: b.code,
        address: b.address,
      })),
    };
  }

  public static async forgotPassword(email: string): Promise<{ message: string }> {
    const genericMessage = { message: 'If an account exists, a password reset link has been sent.' };
    const user = await UserModel.findOne({ email: email.toLowerCase() });
    if (!user) {
      return genericMessage;
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordTokenHash = hashResetToken(resetToken);
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    // Delivered in the background so the response (and its timing) is identical whether or not
    // the account exists. The raw token is never returned or logged; with the default `console`
    // transport nothing is sent at all (see EmailService).
    const resetLink = `${env.APP_URL.replace(/\/$/, '')}/reset-password?token=${resetToken}`;
    EmailService.sendInBackground(passwordResetEmail(user.email, user.name, resetLink));

    return genericMessage;
  }

  public static async resetPassword(token: string, newPass: string): Promise<{ message: string }> {
    const tokenHash = hashResetToken(token);
    const user = await UserModel.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      throw new AppError('Password reset token is invalid or has expired', 400, 'INVALID_RESET_TOKEN');
    }

    const salt = await bcrypt.genSalt(10);
    user.passwordHash = await bcrypt.hash(newPass, salt);
    user.resetPasswordTokenHash = undefined;
    user.resetPasswordExpires = undefined;
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    return { message: 'Password has been successfully reset.' };
  }

  public static async acceptInvite(dto: {
    token: string;
    password: string;
    name?: string;
    phone?: string;
  }): Promise<AuthResult> {
    const tokenHash = hashResetToken(dto.token);
    const user = await UserModel.findOne({
      inviteTokenHash: tokenHash,
      inviteExpires: { $gt: new Date() },
    });

    if (!user) {
      throw new AppError('Invite token is invalid or has expired', 400, 'INVALID_INVITE_TOKEN');
    }

    const membership = await MembershipModel.findOne({
      userId: user._id,
      status: { $in: ['invited', 'active'] },
    });

    if (!membership) {
      throw new AppError('No pending staff invite found for this account', 404, 'NO_MEMBERSHIP');
    }

    const salt = await bcrypt.genSalt(10);
    user.passwordHash = await bcrypt.hash(dto.password, salt);
    user.inviteTokenHash = undefined;
    user.inviteExpires = undefined;
    user.isActive = true;
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    if (dto.name?.trim()) user.name = dto.name.trim();
    if (dto.phone?.trim()) user.phone = dto.phone.trim();
    await user.save();

    if (membership.status !== 'active') {
      membership.status = 'active';
      await membership.save();
    }

    const branchIds = membership.assignedBranchIds.map((b: any) => b.toString());
    const activeBranchId = branchIds[0] || '';
    const permissions: Permission[] =
      DefaultRolePermissions[membership.role as keyof typeof DefaultRolePermissions] || [];

    const scope: AuthScope = {
      userId: user._id.toString(),
      businessId: membership.businessId.toString(),
      branchIds,
      activeBranchId,
      role: membership.role,
      permissions,
    };

    const tokenVersion = user.tokenVersion ?? 0;
    const accessToken = generateAccessToken({
      userId: scope.userId,
      businessId: scope.businessId,
      activeBranchId: scope.activeBranchId,
      role: scope.role,
      tokenVersion,
    });
    const refreshToken = generateRefreshToken({
      userId: scope.userId,
      tokenVersion,
      activeBranchId: scope.activeBranchId,
    });

    return {
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        phone: user.phone,
      },
      scope,
      tokens: {
        accessToken,
        refreshToken,
      },
    };
  }

  public static async logout(userId?: string): Promise<void> {
    if (!userId) return;
    await UserModel.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
  }

  public static async switchBranch(
    userId: string,
    branchId: string,
    businessId?: string
  ): Promise<{ accessToken: string; refreshToken: string; activeBranchId: string; branch: any }> {
    const user = await UserModel.findById(userId);
    if (!user || user.isActive === false) {
      throw new AppError('Account is suspended or inactive', 403, 'ACCOUNT_INACTIVE');
    }

    const membership = await MembershipModel.findOne({
      userId,
      status: 'active',
      ...(businessId ? { businessId } : {}),
    });

    if (!membership) {
      throw new AppError('No active membership found', 403, 'NO_MEMBERSHIP');
    }

    const branchIds = membership.assignedBranchIds.map((b: any) => b.toString());
    if (!branchIds.includes(branchId)) {
      throw new AppError('You do not have access to this branch', 403, 'BRANCH_ACCESS_DENIED');
    }

    const branch = await BranchModel.findById(branchId);
    if (
      !branch ||
      !branch.isActive ||
      branch.businessId?.toString() !== membership.businessId.toString()
    ) {
      throw new AppError('Branch not found or inactive', 404, 'BRANCH_NOT_FOUND');
    }

    const tokenVersion = user.tokenVersion ?? 0;
    const accessToken = generateAccessToken({
      userId,
      businessId: membership.businessId.toString(),
      activeBranchId: branchId,
      role: membership.role,
      tokenVersion,
    });
    const refreshToken = generateRefreshToken({
      userId,
      tokenVersion,
      activeBranchId: branchId,
    });

    return {
      accessToken,
      refreshToken,
      activeBranchId: branchId,
      branch: {
        id: branch._id.toString(),
        name: branch.name,
        code: branch.code,
        address: branch.address,
      },
    };
  }
}
