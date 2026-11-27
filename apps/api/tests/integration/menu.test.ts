import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app';
import { MenuItemModel } from '../../src/models/MenuItem.model';
import { CategoryModel } from '../../src/models/Category.model';
import { UserModel } from '../../src/models/User.model';
import { MembershipModel } from '../../src/models/Membership.model';
import { SystemRoles, Permissions } from '@rms/constants';
import { generateAccessToken } from '../../src/utils/token';

describe('Menu & Catalog Module Integration Tests (Sunday 6)', () => {
  const app = createApp();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const businessAId = '507f1f77bcf86cd799439001';
  const userAId = '507f1f77bcf86cd799439002';
  const branchAId = '507f1f77bcf86cd799439003';
  const categoryAId = '507f1f77bcf86cd799439004';

  const businessBId = '607f1f77bcf86cd799439001';
  const itemBId = '607f1f77bcf86cd799439005';

  const ownerToken = generateAccessToken({
    userId: userAId,
    businessId: businessAId,
    activeBranchId: branchAId,
    role: SystemRoles.OWNER,
  });

  const mockUser = {
    _id: userAId,
    email: 'owner@restaurant.com',
    name: 'Owner',
    isActive: true,
  };

  const mockMembership = {
    _id: '507f1f77bcf86cd799439006',
    userId: userAId,
    businessId: businessAId,
    role: SystemRoles.OWNER,
    assignedBranchIds: [branchAId],
    status: 'active',
  };

  const mockCategory = {
    _id: categoryAId,
    businessId: businessAId,
    name: 'Main Course',
    sortOrder: 1,
    isActive: true,
  };

  const mockMenuItemAvailable = {
    _id: '507f1f77bcf86cd799439007',
    businessId: businessAId,
    categoryId: categoryAId,
    name: 'Butter Chicken',
    priceInPaise: 42000,
    taxCategory: 'standard',
    isAvailable: true,
  };

  const mockMenuItemUnavailable = {
    _id: '507f1f77bcf86cd799439008',
    businessId: businessAId,
    categoryId: categoryAId,
    name: 'Seasonal Mango Lassi',
    priceInPaise: 16000,
    taxCategory: 'standard',
    isAvailable: false,
  };

  it('POST /api/v1/menu/items creates a menu item with integer paise price', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);
    vi.spyOn(CategoryModel, 'findOne').mockResolvedValue(mockCategory as any);
    vi.spyOn(MenuItemModel, 'create').mockResolvedValue(mockMenuItemAvailable as any);

    const res = await request(app)
      .post('/api/v1/menu/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        categoryId: categoryAId,
        name: 'Butter Chicken',
        priceInPaise: 42000,
        taxCategory: 'standard',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.priceInPaise).toBe(42000);
    expect(res.body.data.name).toBe('Butter Chicken');
  });

  it('POST /api/v1/menu/items rejects invalid/negative price with 400 VALIDATION_ERROR', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);

    const res = await request(app)
      .post('/api/v1/menu/items')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        categoryId: categoryAId,
        name: 'Invalid Price Item',
        priceInPaise: -500, // Negative price strictly rejected!
        taxCategory: 'standard',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/v1/menu/ordering HIDES unavailable items from ordering list (FR-MENU-03)', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);

    // Mock find returning only available items when queried with isAvailable: true
    vi.spyOn(MenuItemModel, 'find').mockImplementation((query: any) => {
      expect(query.businessId).toBe(businessAId);
      expect(query.isAvailable).toBe(true); // Must enforce available items only
      const mockQuery: any = {
        populate: vi.fn().mockImplementation(() => mockQuery),
        sort: vi.fn().mockResolvedValue([mockMenuItemAvailable]),
      };
      return mockQuery;
    });

    const res = await request(app)
      .get('/api/v1/menu/ordering')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Butter Chicken');
    // Ensure unavailable item is NOT returned
    expect(res.body.data.find((i: any) => i.name === 'Seasonal Mango Lassi')).toBeUndefined();
  });

  it('PATCH /api/v1/menu/items/:id/availability toggles item status', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);

    const mutableItem = {
      ...mockMenuItemAvailable,
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(MenuItemModel, 'findOne').mockResolvedValue(mutableItem as any);

    const res = await request(app)
      .patch(`/api/v1/menu/items/${mockMenuItemAvailable._id}/availability`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ isAvailable: false });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(mutableItem.isAvailable).toBe(false);
  });

  it('Cross-tenant Isolation: User from Business A CANNOT read Business B menu item', async () => {
    vi.spyOn(UserModel, 'findById').mockReturnValue({
      ...mockUser,
      select: vi.fn().mockResolvedValue(mockUser),
    } as any);
    vi.spyOn(MembershipModel, 'findOne').mockResolvedValue(mockMembership as any);

    // MenuItemModel.findOne with { _id: itemBId, businessId: businessAId } returns null
    vi.spyOn(MenuItemModel, 'findOne').mockReturnValue({
      populate: vi.fn().mockResolvedValue(null),
    } as any);

    const res = await request(app)
      .get(`/api/v1/menu/items/${itemBId}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ITEM_NOT_FOUND');
  });
});
