import { MenuItemModel } from '../../models/MenuItem.model';
import { CategoryModel } from '../../models/Category.model';
import { ModifierGroupModel } from '../../models/ModifierGroup.model';
import { AuthScope } from '@rms/types';
import { AppError } from '../../utils/errors';
import { escapeRegex } from '../../utils/regex';
import { executeBoundedList } from '../../utils/pagination';

export interface CreateMenuItemDTO {
  categoryId: string;
  branchId?: string;
  name: string;
  description?: string;
  priceInPaise: number;
  taxCategory?: 'standard' | 'exempt' | 'special';
  station?: string;
  isVeg?: boolean;
  prepTimeMinutes?: number;
  calories?: number;
  isPopular?: boolean;
  imageUrl?: string;
  isAvailable?: boolean;
  modifierGroupIds?: string[];
}

export interface UpdateMenuItemDTO {
  categoryId?: string;
  branchId?: string;
  name?: string;
  description?: string;
  priceInPaise?: number;
  taxCategory?: 'standard' | 'exempt' | 'special';
  station?: string;
  isVeg?: boolean;
  prepTimeMinutes?: number;
  calories?: number;
  isPopular?: boolean;
  imageUrl?: string;
  isAvailable?: boolean;
  modifierGroupIds?: string[];
}

export class MenuService {
  /**
   * Management list view (shows all items including out of stock)
   */
  public static async listMenuItems(
    query: { categoryId?: string; search?: string; status?: string; page?: number; limit?: number },
    scope: AuthScope
  ) {
    const filter: any = { businessId: scope.businessId };

    if (query.categoryId) {
      filter.categoryId = query.categoryId;
    }

    if (query.status === 'available') {
      filter.isAvailable = true;
    } else if (query.status === 'unavailable') {
      filter.isAvailable = false;
    }

    if (query.search) {
      filter.name = { $regex: escapeRegex(query.search.trim()), $options: 'i' };
    }

    const cursor = MenuItemModel.find(filter)
      .populate('categoryId', 'name')
      .sort({ createdAt: -1 });

    const { docs: items, meta } = await executeBoundedList(cursor, MenuItemModel, filter, {
      page: query.page,
      limit: query.limit,
      defaultLimit: 100,
    });

    const formatted = items.map((item: any) => ({
      id: item._id.toString(),
      categoryId: item.categoryId?._id?.toString() || item.categoryId,
      categoryName: item.categoryId?.name || 'Uncategorized',
      name: item.name,
      description: item.description,
      priceInPaise: item.priceInPaise,
      taxCategory: item.taxCategory,
      station: item.station || 'kitchen',
      isVeg: item.isVeg !== false,
      prepTimeMinutes: item.prepTimeMinutes ?? 15,
      calories: item.calories,
      isPopular: Boolean(item.isPopular),
      imageUrl: item.imageUrl,
      isAvailable: item.isAvailable,
      modifierGroupIds: (item.modifierGroupIds || []).map((m: any) => m.toString()),
      createdAt: item.createdAt,
    }));

    return { items: formatted, meta };
  }

  /**
   * Waiter/Customer Ordering view (FR-MENU-03: Unavailable items hidden from ordering lists)
   */
  public static async getOrderingMenu(scope: AuthScope) {
    const items = await MenuItemModel.find({
      businessId: scope.businessId,
      isAvailable: true, // STRICT FILTER: Only available items
    })
      .populate([
        { path: 'categoryId', select: 'name sortOrder isActive' },
        { path: 'modifierGroupIds' },
      ])
      .sort({ 'categoryId.sortOrder': 1, name: 1 });

    return items
      .filter((item: any) => !item.categoryId || item.categoryId.isActive !== false)
      .map((item: any) => ({
      id: item._id.toString(),
      categoryId: item.categoryId?._id?.toString() || item.categoryId,
      categoryName: item.categoryId?.name || 'General',
      name: item.name,
      description: item.description,
      priceInPaise: item.priceInPaise,
      taxCategory: item.taxCategory,
      station: item.station || 'kitchen',
      isVeg: item.isVeg !== false,
      prepTimeMinutes: item.prepTimeMinutes ?? 15,
      calories: item.calories,
      isPopular: Boolean(item.isPopular),
      imageUrl: item.imageUrl,
      isAvailable: true,
      modifierGroupIds: (item.modifierGroupIds || []).map((m: any) =>
        m._id ? m._id.toString() : m.toString()
      ),
      modifierGroups: (item.modifierGroupIds || [])
        .filter((m: any) => m && m._id && typeof m === 'object')
        .map((m: any) => ({
          id: m._id.toString(),
          name: m.name,
          selectionType: m.selectionType || 'multiple',
          minSelections: m.minSelections ?? 0,
          maxSelections: m.maxSelections,
          options: (m.options || []).map((opt: any) => ({
            id: opt._id?.toString(),
            name: opt.name,
            priceInPaise: opt.priceInPaise,
            isAvailable: opt.isAvailable !== false,
          })),
        })),
    }));
  }

  public static async getMenuItemById(id: string, scope: AuthScope) {
    const item = await MenuItemModel.findOne({
      _id: id,
      businessId: scope.businessId,
    }).populate('categoryId', 'name');

    if (!item) {
      throw new AppError('Menu item not found in this business', 404, 'ITEM_NOT_FOUND');
    }

    return {
      id: item._id.toString(),
      categoryId: item.categoryId?._id?.toString() || item.categoryId,
      name: item.name,
      description: item.description,
      priceInPaise: item.priceInPaise,
      taxCategory: item.taxCategory,
      imageUrl: item.imageUrl,
      isAvailable: item.isAvailable,
      modifierGroupIds: (item.modifierGroupIds || []).map((m: any) => m.toString()),
      createdAt: item.createdAt,
    };
  }

  public static async createMenuItem(dto: CreateMenuItemDTO, scope: AuthScope) {
    // Verify category belongs to business
    const category = await CategoryModel.findOne({
      _id: dto.categoryId,
      businessId: scope.businessId,
    });

    if (!category) {
      throw new AppError('Target category does not exist in this business', 400, 'INVALID_CATEGORY');
    }

    if (dto.modifierGroupIds && dto.modifierGroupIds.length > 0) {
      const validGroups = await ModifierGroupModel.find({
        _id: { $in: dto.modifierGroupIds },
        businessId: scope.businessId,
      });
      if (validGroups.length !== dto.modifierGroupIds.length) {
        throw new AppError('One or more modifier groups do not belong to this business', 400, 'INVALID_MODIFIER_GROUP');
      }
    }

    const item = await MenuItemModel.create({
      businessId: scope.businessId,
      branchId: dto.branchId,
      categoryId: dto.categoryId,
      name: dto.name,
      description: dto.description,
      priceInPaise: dto.priceInPaise,
      taxCategory: dto.taxCategory || 'standard',
      station: dto.station || 'kitchen',
      isVeg: dto.isVeg !== undefined ? dto.isVeg : true,
      prepTimeMinutes: dto.prepTimeMinutes ?? 15,
      calories: dto.calories,
      isPopular: dto.isPopular ?? false,
      imageUrl: dto.imageUrl,
      isAvailable: dto.isAvailable !== undefined ? dto.isAvailable : true,
      modifierGroupIds: dto.modifierGroupIds || [],
    });

    return {
      id: item._id.toString(),
      categoryId: item.categoryId.toString(),
      name: item.name,
      description: item.description,
      priceInPaise: item.priceInPaise,
      taxCategory: item.taxCategory,
      station: item.station || 'kitchen',
      isVeg: item.isVeg !== false,
      prepTimeMinutes: item.prepTimeMinutes ?? 15,
      calories: item.calories,
      isPopular: Boolean(item.isPopular),
      imageUrl: item.imageUrl,
      isAvailable: item.isAvailable,
      modifierGroupIds: item.modifierGroupIds,
    };
  }

  public static async updateMenuItem(id: string, dto: UpdateMenuItemDTO, scope: AuthScope) {
    const item = await MenuItemModel.findOne({
      _id: id,
      businessId: scope.businessId,
    });

    if (!item) {
      throw new AppError('Menu item not found in this business', 404, 'ITEM_NOT_FOUND');
    }

    if (dto.categoryId) {
      const category = await CategoryModel.findOne({
        _id: dto.categoryId,
        businessId: scope.businessId,
      });
      if (!category) {
        throw new AppError('Category not found in this business', 400, 'INVALID_CATEGORY');
      }
      item.categoryId = dto.categoryId as any;
    }

    if (dto.name) item.name = dto.name;
    if (dto.description !== undefined) item.description = dto.description;
    if (dto.priceInPaise !== undefined) item.priceInPaise = dto.priceInPaise;
    if (dto.taxCategory) item.taxCategory = dto.taxCategory;
    if (dto.station) item.station = dto.station;
    if (dto.isVeg !== undefined) item.isVeg = dto.isVeg;
    if (dto.prepTimeMinutes !== undefined) item.prepTimeMinutes = dto.prepTimeMinutes;
    if (dto.calories !== undefined) item.calories = dto.calories;
    if (dto.isPopular !== undefined) item.isPopular = dto.isPopular;
    if (dto.imageUrl !== undefined) item.imageUrl = dto.imageUrl;
    if (dto.isAvailable !== undefined) item.isAvailable = dto.isAvailable;
    if (dto.modifierGroupIds) {
      if (dto.modifierGroupIds.length > 0) {
        const validGroups = await ModifierGroupModel.find({
          _id: { $in: dto.modifierGroupIds },
          businessId: scope.businessId,
        });
        if (validGroups.length !== dto.modifierGroupIds.length) {
          throw new AppError('One or more modifier groups do not belong to this business', 400, 'INVALID_MODIFIER_GROUP');
        }
      }
      item.modifierGroupIds = dto.modifierGroupIds as any;
    }

    await item.save();

    return {
      id: item._id.toString(),
      categoryId: item.categoryId.toString(),
      name: item.name,
      description: item.description,
      priceInPaise: item.priceInPaise,
      taxCategory: item.taxCategory,
      station: item.station || 'kitchen',
      isVeg: item.isVeg !== false,
      prepTimeMinutes: item.prepTimeMinutes ?? 15,
      calories: item.calories,
      isPopular: Boolean(item.isPopular),
      imageUrl: item.imageUrl,
      isAvailable: item.isAvailable,
      modifierGroupIds: (item.modifierGroupIds || []).map((m: any) => m.toString()),
    };
  }

  public static async toggleAvailability(id: string, isAvailable: boolean, scope: AuthScope) {
    const item = await MenuItemModel.findOne({
      _id: id,
      businessId: scope.businessId,
    });

    if (!item) {
      throw new AppError('Menu item not found in this business', 404, 'ITEM_NOT_FOUND');
    }

    item.isAvailable = isAvailable;
    await item.save();

    return {
      id: item._id.toString(),
      name: item.name,
      isAvailable: item.isAvailable,
    };
  }

  public static async deleteMenuItem(id: string, scope: AuthScope) {
    const deleted = await MenuItemModel.findOneAndDelete({
      _id: id,
      businessId: scope.businessId,
    });

    if (!deleted) {
      throw new AppError('Menu item not found in this business', 404, 'ITEM_NOT_FOUND');
    }

    return { deleted: true, id };
  }
}
