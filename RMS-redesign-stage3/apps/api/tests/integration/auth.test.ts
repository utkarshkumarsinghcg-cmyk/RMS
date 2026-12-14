import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app';
import { UserModel } from '../../src/models/User.model';
import { BusinessModel } from '../../src/models/Business.model';
import { BranchModel } from '../../src/models/Branch.model';
import { MembershipModel } from '../../src/models/Membership.model';
import { SystemRoles, Permissions } from '@rms/constants';
import { generateAccessToken } from '../../src/utils/token';

describe('Authentication & Membership Integration Tests', () => {
  const app = createApp();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const mockUser = {
    _id: '507f1f77bcf86cd799439011',
    email: 'chef@restaurant.com',
    passwordHash: '$2a$10$wT2X08.h.JcIeU9.7/hJve63tO0lY7Fq73k7YfIuT1nK1O00Wk/wO', // hashed "Password123"
    name: 'Chef Mario',
    phone: '9876543210',
    isActive: true,
  };

  const mockBusiness = {
    _id: '507f1f77bcf86cd799439012',
    name: 'Mario Trattoria',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
  };

  const mockBranch = {
    _id: '507f1f77bcf86cd799439013',
    businessId: mockBusiness._id,
    name: 'Main Branch',
    code: 'MAIN',
    address: '123 Pizza Street',
    phone: '9876543210',
  };

  const mockMembership = {
    _id: '507f1f77bcf86cd799439014',
    userId: mockUser._id,
    businessId: mockBusiness._id,
    role: SystemRoles.OWNER,
    assignedBranchIds: [mockBranch._id],
    status: 'active',
  };

  it('POST /api/v1/auth/login with invalid email or password returns 401', async () => {
    vi.spyOn(UserModel, 'findOne').mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nonexistent@restaurant.com', password: 'wrongpassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('POST /api/v1/auth/register validates payload with Zod and creates account', async () => {
    vi.spyOn(UserModel, 'findOne').mockResolvedValue(null);
    vi.spyOn(UserModel, 'create').mockResolvedValue(mockUser as any);
    vi.spyOn(BusinessModel, 'create').mockResolvedValue(mockBusiness as any);
    vi.spyOn(BranchModel, 'create').mockResolvedValue(mockBranch as any);
    vi.spyOn(MembershipModel, 'create').mockResolvedValue(mockMembership as any);

    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: 'newowner@restaurant.com',
        password: 'SecurePassword123',
        name: 'New Owner',
        phone: '9999999999',
        businessName: 'Gourmet Bistro',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tokens).toHaveProperty('accessToken');
    expect(res.body.data.tokens).toHaveProperty('refreshToken');
    expect(res.body.data.scope.role).toBe(SystemRoles.OWNER);
    expect(res.body.data.scope.businessId).toBe(mockBusiness._id);
  });

  it('GET /api/v1/auth/me resolves verified AuthScope from token', async () => {
    const mockFindByIdObj = {
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    };
    vi.spyOn(UserModel, 'findById').mockReturnValue(mockFindByIdObj as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
    vi.spyOn(BusinessModel, 'findById').mockResolvedValue(mockBusiness as any);
    vi.spyOn(BranchModel, 'find').mockResolvedValue([mockBranch] as any);

    const token = generateAccessToken({
      userId: mockUser._id,
      businessId: mockBusiness._id,
      activeBranchId: mockBranch._id,
      role: SystemRoles.OWNER,
    });

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.scope).toEqual(
      expect.objectContaining({
        userId: mockUser._id,
        businessId: mockBusiness._id,
        role: SystemRoles.OWNER,
      })
    );
    expect(res.body.data.scope.permissions).toContain(Permissions.ORDERS_CREATE);
    expect(res.body.data.scope.permissions).toContain(Permissions.BUSINESS_UPDATE);
  });

  it('Rejects requests without valid tokens with 401 UNAUTHENTICATED', async () => {
    const res = await request(app).get('/api/v1/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('requirePermission enforces granular permission keys', async () => {
    // Waiter role does NOT have BUSINESS_UPDATE permission
    const waiterMembership = {
      ...mockMembership,
      role: SystemRoles.WAITER,
    };

    const mockFindByIdObj = {
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    };
    vi.spyOn(UserModel, 'findById').mockReturnValue(mockFindByIdObj as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(waiterMembership as any);

    const waiterToken = generateAccessToken({
      userId: mockUser._id,
      businessId: mockBusiness._id,
      activeBranchId: mockBranch._id,
      role: SystemRoles.WAITER,
    });

    const res = await request(app)
      .get('/api/v1/test-protected')
      .set('Authorization', `Bearer ${waiterToken}`);

    // Waiter must be rejected with 403 Forbidden
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('POST /api/v1/auth/switch-branch switches active branch and returns new access token', async () => {
    const branch2 = {
      _id: '507f1f77bcf86cd799439099',
      businessId: mockBusiness._id,
      name: 'North Branch',
      code: 'NORTH',
      address: '456 North Avenue',
      isActive: true,
    };

    const multiBranchMembership = {
      ...mockMembership,
      assignedBranchIds: [mockBranch._id, branch2._id],
    };

    vi.spyOn(UserModel, 'findById').mockResolvedValue(mockUser as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(multiBranchMembership as any);
    vi.spyOn(BranchModel, 'findById').mockResolvedValue(branch2 as any);

    const token = generateAccessToken({
      userId: mockUser._id,
      businessId: mockBusiness._id,
      activeBranchId: mockBranch._id,
      role: SystemRoles.OWNER,
    });

    const res = await request(app)
      .post('/api/v1/auth/switch-branch')
      .set('Authorization', `Bearer ${token}`)
      .send({ branchId: branch2._id });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.activeBranchId).toBe(branch2._id);
    expect(res.body.data.branch.name).toBe('North Branch');
    expect(res.body.data.tokens || res.body.data).toHaveProperty('accessToken');
  });

  it('POST /api/v1/auth/switch-branch returns 403 when unauthorized branch requested', async () => {
    vi.spyOn(UserModel, 'findById').mockResolvedValue(mockUser as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);

    const token = generateAccessToken({
      userId: mockUser._id,
      businessId: mockBusiness._id,
      activeBranchId: mockBranch._id,
      role: SystemRoles.OWNER,
    });

    const res = await request(app)
      .post('/api/v1/auth/switch-branch')
      .set('Authorization', `Bearer ${token}`)
      .send({ branchId: '507f1f77bcf86cd799439088' }); // not in assignedBranchIds

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BRANCH_ACCESS_DENIED');
  });
});
