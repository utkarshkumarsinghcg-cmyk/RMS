import { ModifierGroupModel, IModifierGroup } from '../../models/ModifierGroup.model';
import { MenuItemModel } from '../../models/MenuItem.model';
import { AuthScope } from '@rms/types';
import { AppError } from '../../utils/errors';
import { executeBoundedList } from '../../utils/pagination';

export interface CreateModifierGroupDTO {
  name: string;
  selectionType?: 'single' | 'multiple';
  minSelections?: number;
  maxSelections?: number;
  options: {
    name: string;
    priceInPaise: number;
    isAvailable?: boolean;
  }[];
}

export interface UpdateModifierGroupDTO {
  name?: string;
  selectionType?: 'single' | 'multiple';
  minSelections?: number;
  maxSelections?: number;
  options?: {
    name: string;
    priceInPaise: number;
    isAvailable?: boolean;
  }[];
}

export class ModifierService {
  public static async listModifierGroups(scope: AuthScope) {
    const filter = { businessId: scope.businessId };
    const cursor = ModifierGroupModel.find(filter).sort({ name: 1 });
    const { docs: groups } = await executeBoundedList(cursor, ModifierGroupModel, filter, {
      defaultLimit: 100,
    });

    return groups.map((g) => this.formatGroup(g));
  }

  public static async getModifierGroupById(id: string, scope: AuthScope) {
    const group = await ModifierGroupModel.findOne({
      _id: id,
      businessId: scope.businessId,
    });

    if (!group) {
      throw new AppError('Modifier group not found', 404, 'MODIFIER_GROUP_NOT_FOUND');
    }

    return this.formatGroup(group);
  }

  public static async createModifierGroup(dto: CreateModifierGroupDTO, scope: AuthScope) {
    const existing = await ModifierGroupModel.findOne({
      businessId: scope.businessId,
      name: dto.name.trim(),
    });

    if (existing) {
      throw new AppError(
        `Modifier group '${dto.name}' already exists in this business`,
        409,
        'MODIFIER_GROUP_EXISTS'
      );
    }

    const minSelections = dto.minSelections ?? (dto.selectionType === 'single' ? 1 : 0);
    const maxSelections = dto.maxSelections ?? 1;

    if (minSelections > maxSelections) {
      throw new AppError(
        'minSelections cannot be greater than maxSelections',
        400,
        'INVALID_SELECTION_RANGE'
      );
    }

    const group = await ModifierGroupModel.create({
      businessId: scope.businessId,
      branchId: scope.activeBranchId,
      name: dto.name.trim(),
      selectionType: dto.selectionType || 'single',
      minSelections,
      maxSelections,
      options: dto.options.map((opt) => ({
        name: opt.name.trim(),
        priceInPaise: opt.priceInPaise,
        isAvailable: opt.isAvailable ?? true,
      })),
    });

    return this.formatGroup(group);
  }

  public static async updateModifierGroup(
    id: string,
    dto: UpdateModifierGroupDTO,
    scope: AuthScope
  ) {
    const group = await ModifierGroupModel.findOne({
      _id: id,
      businessId: scope.businessId,
    });

    if (!group) {
      throw new AppError('Modifier group not found', 404, 'MODIFIER_GROUP_NOT_FOUND');
    }

    if (dto.name && dto.name.trim() !== group.name) {
      const existing = await ModifierGroupModel.findOne({
        businessId: scope.businessId,
        name: dto.name.trim(),
        _id: { $ne: id },
      });
      if (existing) {
        throw new AppError(`Modifier group '${dto.name}' already exists`, 409, 'MODIFIER_GROUP_EXISTS');
      }
      group.name = dto.name.trim();
    }

    if (dto.selectionType) group.selectionType = dto.selectionType;
    if (dto.minSelections !== undefined) group.minSelections = dto.minSelections;
    if (dto.maxSelections !== undefined) group.maxSelections = dto.maxSelections;

    if (group.minSelections > group.maxSelections) {
      throw new AppError('minSelections cannot exceed maxSelections', 400, 'INVALID_SELECTION_RANGE');
    }

    if (dto.options) {
      group.options = dto.options.map((opt) => ({
        name: opt.name.trim(),
        priceInPaise: opt.priceInPaise,
        isAvailable: opt.isAvailable ?? true,
      })) as any;
    }

    await group.save();
    return this.formatGroup(group);
  }

  public static async deleteModifierGroup(id: string, scope: AuthScope) {
    const group = await ModifierGroupModel.findOne({
      _id: id,
      businessId: scope.businessId,
    });

    if (!group) {
      throw new AppError('Modifier group not found', 404, 'MODIFIER_GROUP_NOT_FOUND');
    }

    // Check if any menu item is linked to this modifier group
    const isLinked = await MenuItemModel.exists({
      businessId: scope.businessId,
      modifierGroupIds: id,
    });

    if (isLinked) {
      throw new AppError(
        'Cannot delete modifier group while assigned to menu items',
        400,
        'MODIFIER_GROUP_IN_USE'
      );
    }

    await ModifierGroupModel.deleteOne({ _id: id });
    return { message: 'Modifier group removed successfully' };
  }

  private static formatGroup(group: IModifierGroup) {
    return {
      id: group._id.toString(),
      name: group.name,
      selectionType: group.selectionType,
      minSelections: group.minSelections,
      maxSelections: group.maxSelections,
      options: group.options.map((opt: any) => ({
        id: opt._id?.toString(),
        name: opt.name,
        priceInPaise: opt.priceInPaise,
        isAvailable: opt.isAvailable,
      })),
      createdAt: group.createdAt,
      updatedAt: group.updatedAt,
    };
  }
}
