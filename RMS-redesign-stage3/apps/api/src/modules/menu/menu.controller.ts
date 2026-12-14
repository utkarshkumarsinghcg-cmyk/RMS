import { Request, Response, NextFunction } from 'express';
import { MenuService } from './menu.service';
import { CategoryService } from './category.service';
import { StorageService } from '../../services/storage.service';
import { ApiResponse } from '@rms/types';

export class MenuController {
  // Category Handlers
  public static async listCategories(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const categories = await CategoryService.listCategories(req.authScope!);
      res.status(200).json({ success: true, data: categories });
    } catch (err) {
      next(err);
    }
  }

  public static async createCategory(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const category = await CategoryService.createCategory(req.body, req.authScope!);
      res.status(201).json({ success: true, data: category });
    } catch (err) {
      next(err);
    }
  }

  public static async updateCategory(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const category = await CategoryService.updateCategory(req.params.id as string, req.body, req.authScope!);
      res.status(200).json({ success: true, data: category });
    } catch (err) {
      next(err);
    }
  }

  public static async deleteCategory(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await CategoryService.deleteCategory(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  // Menu Item Handlers
  public static async listItems(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await MenuService.listMenuItems(req.query as any, req.authScope!);
      res.status(200).json({
        success: true,
        data: result.items,
        ...(result.meta ? { meta: result.meta } : {}),
      });
    } catch (err) {
      next(err);
    }
  }

  public static async getOrderingMenu(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const items = await MenuService.getOrderingMenu(req.authScope!);
      res.status(200).json({ success: true, data: items });
    } catch (err) {
      next(err);
    }
  }

  public static async getItemById(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const item = await MenuService.getMenuItemById(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  }

  public static async createItem(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const item = await MenuService.createMenuItem(req.body, req.authScope!);
      res.status(201).json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  }

  public static async updateItem(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const item = await MenuService.updateMenuItem(req.params.id as string, req.body, req.authScope!);
      res.status(200).json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  }

  public static async toggleAvailability(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await MenuService.toggleAvailability(
        req.params.id as string,
        req.body.isAvailable,
        req.authScope!
      );
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  public static async deleteItem(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await MenuService.deleteMenuItem(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  public static async getSignedUploadUrl(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const fileName = (req.query.fileName as string) || 'menu-item.jpg';
      const contentType = (req.query.contentType as string) || 'image/jpeg';
      const signedUrl = await StorageService.getSignedUploadUrl(fileName, contentType);
      res.status(200).json({ success: true, data: signedUrl });
    } catch (err) {
      next(err);
    }
  }
}
