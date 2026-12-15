import { Request, Response, NextFunction } from 'express';
import { PublicService } from './public.service';
import { ApiResponse } from '@rms/types';

export class PublicController {
  public static async getTableMenu(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const branchId = typeof req.query.branchId === 'string' ? req.query.branchId : undefined;
      const data = await PublicService.getPublicTableMenu(req.params.tableId as string, branchId);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  public static async createTableOrder(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const branchId = typeof req.query.branchId === 'string' ? req.query.branchId : undefined;
      const headerIdem = req.header('idempotency-key') || req.header('x-idempotency-key');
      const data = await PublicService.placePublicTableOrder(req.params.tableId as string, branchId, {
        ...req.body,
        idempotencyKey: headerIdem || req.body?.idempotencyKey,
      });
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  public static async getOrderStatus(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const branchId = typeof req.query.branchId === 'string' ? req.query.branchId : '';
      const data = await PublicService.getPublicOrderStatus(req.params.orderId as string, branchId);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  public static async createServiceRequest(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const branchId = typeof req.query.branchId === 'string' ? req.query.branchId : undefined;
      const data = await PublicService.createPublicServiceRequest(req.params.tableId as string, branchId, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  public static async listVenues(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const table = typeof req.query.table === 'string' ? req.query.table : undefined;
      const data = await PublicService.listPublicVenues(table);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}
