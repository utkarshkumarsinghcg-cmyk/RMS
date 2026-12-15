import { Request, Response, NextFunction } from 'express';
import { ModifierService } from './modifier.service';
import { ApiResponse } from '@rms/types';

export class ModifierController {
  public static async list(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const groups = await ModifierService.listModifierGroups(req.authScope!);
      res.status(200).json({ success: true, data: groups });
    } catch (err) {
      next(err);
    }
  }

  public static async getById(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const group = await ModifierService.getModifierGroupById(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: group });
    } catch (err) {
      next(err);
    }
  }

  public static async create(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const group = await ModifierService.createModifierGroup(req.body, req.authScope!);
      res.status(201).json({ success: true, data: group });
    } catch (err) {
      next(err);
    }
  }

  public static async update(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const group = await ModifierService.updateModifierGroup(
        req.params.id as string,
        req.body,
        req.authScope!
      );
      res.status(200).json({ success: true, data: group });
    } catch (err) {
      next(err);
    }
  }

  public static async delete(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await ModifierService.deleteModifierGroup(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
}
