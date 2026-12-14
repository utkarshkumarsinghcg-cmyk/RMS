import { Request, Response, NextFunction } from 'express';
import { KotService } from './kot.service';
import { ApiResponse } from '@rms/types';

export class KotController {
  public static async list(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await KotService.listTickets(req.authScope!, {
        station: req.query.station as string,
        status: req.query.status as any,
        orderId: req.query.orderId as string,
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      });
      res.status(200).json({
        success: true,
        data: result.items,
        ...(result.meta ? { meta: result.meta } : {}),
      });
    } catch (err) {
      next(err);
    }
  }

  public static async getById(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const ticket = await KotService.getTicketById(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: ticket });
    } catch (err) {
      next(err);
    }
  }

  public static async updateStatus(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const updated = await KotService.updateTicketStatus(
        req.params.id as string,
        req.body.status,
        req.authScope!
      );
      res.status(200).json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
}
