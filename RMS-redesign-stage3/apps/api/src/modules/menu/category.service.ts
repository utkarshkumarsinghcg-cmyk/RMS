import { CategoryModel } from '../../models/Category.model';
import { AuthScope } from '@rms/types';
import { AppError } from '../../utils/errors';

export interface CreateCategoryDTO {
  name: string;
  sortOrder?: number;
  branchId?: string;
}

export interface UpdateCategoryDTO {
  name?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export class CategoryService {
  public static async listCategories(scope: AuthScope) {
    const categories = await CategoryModel.find({
      businessId: scope.businessId,
      isActive: true,
    }).sort({ sortOrder: 1, name: 1 });

    return categories.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      sortOrder: c.sortOrder,
      isActive: c.isActive,
    }));
  }

  public static async createCategory(dto: CreateCategoryDTO, scope: AuthScope) {
    const category = await CategoryModel.create({
      businessId: scope.businessId,
      branchId: dto.branchId,
      name: dto.name,
      sortOrder: dto.sortOrder || 0,
      isActive: true,
    });

    return {
      id: category._id.toString(),
      name: category.name,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
    };
  }

  public static async updateCategory(id: string, dto: UpdateCategoryDTO, scope: AuthScope) {
    const category = await CategoryModel.findOne({
      _id: id,
      businessId: scope.businessId,
    });

    if (!category) {
      throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    }

    if (dto.name) category.name = dto.name;
    if (dto.sortOrder !== undefined) category.sortOrder = dto.sortOrder;
    if (dto.isActive !== undefined) category.isActive = dto.isActive;

    await category.save();

    return {
      id: category._id.toString(),
      name: category.name,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
    };
  }

  public static async deleteCategory(id: string, scope: AuthScope) {
    const category = await CategoryModel.findOne({
      _id: id,
      businessId: scope.businessId,
    });

    if (!category) {
      throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    }

    category.isActive = false;
    await category.save();

    return { message: 'Category removed successfully' };
  }
}
