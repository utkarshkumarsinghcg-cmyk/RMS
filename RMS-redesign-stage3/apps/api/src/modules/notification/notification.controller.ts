import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '@rms/types';
import { NotificationService } from './notification.service';

export class NotificationController {
  public static async list(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const { items, openCount } = await NotificationService.list(req.authScope!, req.query as any);
      res.status(200).json({
        success: true,
        data: items,
        meta: { total: items.length, openCount } as any,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async acknowledge(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await NotificationService.acknowledge(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
}
