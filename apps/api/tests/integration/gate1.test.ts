import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app';
import { BranchModel } from '../../src/models/Branch.model';
import { MembershipModel } from '../../src/models/Membership.model';
import { UserModel } from '../../src/models/User.model';
import { AuditLogModel } from '../../src/models/AuditLog.model';
import { SystemRoles, Permissions } from '@rms/constants';
import { generateAccessToken } from '../../src/utils/token';

describe('Gate 1: Multi-Tenant Isolation & RBAC Security Verification', () => {
  const app = createApp();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // Business A setup
  const businessAId = '507f1f77bcf86cd799439001';
  const userAId = '507f1f77bcf86cd799439002';
  const branchAId = '507f1f77bcf86cd799439003';

  // Business B setup
  const businessBId = '607f1f77bcf86cd799439001';
  const branchBId = '607f1f77bcf86cd799439003';
  const membershipBId = '607f1f77bcf86cd799439004';

  const ownerAToken = generateAccessToken({
    userId: userAId,
    businessId: businessAId,
    activeBranchId: branchAId,
    role: SystemRoles.OWNER,
  });

  const waiterAToken = generateAccessToken({
    userId: userAId,
    businessId: businessAId,
    activeBranchId: branchAId,
    role: SystemRoles.WAITER,
  });

  const mockUserA = {
    _id: userAId,
    email: 'ownerA@business.com',
    name: 'Owner A',
    isActive: true,
  };

  const mockMembershipA = {
    _id: '507f1f77bcf86cd799439004',
    userId: userAId,
    businessId: businessAId,
    role: SystemRoles.OWNER,
    assignedBranchIds: [branchAId],
    status: 'active',
  };

  const mockWaiterMembershipA = {
    _id: '507f1f77bcf86cd799439005',
    userId: userAId,
    businessId: businessAId,
    role: SystemRoles.WAITER,
    assignedBranchIds: [branchAId],
    status: 'active',
  };

  // Mock Branch B belonging to Business B
  const mockBranchB = {
    _id: branchBId,
    businessId: businessBId,
    name: 'Branch in Business B',
    code: 'B-MAIN',
  };

  it('Cross-tenant Isolation: User from Business A CANNOT read Business B branch', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUserA,
      select: vi.fn().mockResolvedValue(mockUserA),
    } as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembershipA as any);

    // BranchModel.findOne with { _id: branchBId, businessId: businessAId } will return null!
    vi.spyOn(BranchModel, 'findOne').mockResolvedValue(null);

    const res = await request(app)
      .get(`/api/v1/branches/${branchBId}`)
      .set('Authorization', `Bearer ${ownerAToken}`);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BRANCH_NOT_FOUND');
  });

  it('Cross-tenant Isolation: User from Business A CANNOT modify Business B staff role', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUserA,
      select: vi.fn().mockResolvedValue(mockUserA),
    } as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembershipA as any);

    // MembershipModel.findOne with { _id: membershipBId, businessId: businessAId } returns null
    vi.spyOn(MembershipModel, 'findOne').mockImplementation((query: any) => {
      if (query._id === membershipBId && query.businessId === businessAId) {
        return Promise.resolve(null) as any;
      }
      return Promise.resolve(mockMembershipA) as any;
    });

    const res = await request(app)
      .patch(`/api/v1/staff/${membershipBId}/role`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        role: SystemRoles.BRANCH_MANAGER,
        reason: 'Attempt cross-tenant takeover',
      });

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('STAFF_NOT_FOUND');
  });

  it('RBAC Enforcement: Waiter CANNOT call owner endpoints (POST /branches)', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUserA,
      select: vi.fn().mockResolvedValue(mockUserA),
    } as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockWaiterMembershipA as any);

    const res = await request(app)
      .post('/api/v1/branches')
      .set('Authorization', `Bearer ${waiterAToken}`)
      .send({
        name: 'Illegal Waiter Branch',
        code: 'HACK',
        address: 'Secret 123',
        phone: '1234567890',
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('RBAC Enforcement: Waiter CANNOT invite staff members', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUserA,
      select: vi.fn().mockResolvedValue(mockUserA),
    } as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockWaiterMembershipA as any);

    const res = await request(app)
      .post('/api/v1/staff/invite')
      .set('Authorization', `Bearer ${waiterAToken}`)
      .send({
        email: 'waiter_friend@business.com',
        name: 'Friend',
        role: SystemRoles.WAITER,
        assignedBranchIds: [branchAId],
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('Audit Log Writing: Changing a staff role writes an audit log entry with actor and reason', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUserA,
      select: vi.fn().mockResolvedValue(mockUserA),
    } as any);

    const targetStaffMembership = {
      _id: '507f1f77bcf86cd799439009',
      businessId: businessAId,
      role: SystemRoles.WAITER,
      assignedBranchIds: [branchAId],
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(MembershipModel, 'findOne').mockImplementation((query: any) => {
      if (query._id === targetStaffMembership._id) {
        return Promise.resolve(targetStaffMembership) as any;
      }
      return Promise.resolve(mockMembershipA) as any;
    });

    const auditSpy = vi.spyOn(AuditLogModel, 'create').mockResolvedValue({} as any);

    const res = await request(app)
      .patch(`/api/v1/staff/${targetStaffMembership._id}/role`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        role: SystemRoles.BRANCH_MANAGER,
        reason: 'Promoted to floor manager',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(targetStaffMembership.role).toBe(SystemRoles.BRANCH_MANAGER);
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'staff.role_change',
        actorId: expect.anything(),
        reason: 'Promoted to floor manager',
      })
    );
  });
});
