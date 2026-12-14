import { Request, Response, NextFunction } from 'express';
import { OrderService } from './order.service';
import { OrderDiscountService } from './order.discount.service';
import { ApiResponse } from '@rms/types';

export class OrderController {
  public static async create(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const order = await OrderService.createOrder(req.body, req.authScope!);
      res.status(201).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }

  public static async list(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await OrderService.listOrders(req.authScope!, {
        page: req.query.page ? parseInt(req.query.page as string, 10) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
        status: req.query.status as any,
        orderType: req.query.orderType as any,
        tableId: req.query.tableId as string,
        search: req.query.search as string,
      });

      res.status(200).json({
        success: true,
        data: result.orders,
        meta: result.meta,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async getById(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const order = await OrderService.getOrderById(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }

  public static async updateStatus(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const updated = await OrderService.updateOrderStatus(
        req.params.id as string,
        req.body.status,
        req.body.reason,
        req.authScope!
      );
      res.status(200).json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  public static async applyDiscount(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const order = await OrderDiscountService.apply(req.params.id as string, req.body, req.authScope!);
      res.status(200).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }

  public static async removeDiscount(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const order = await OrderDiscountService.remove(req.params.id as string, req.body, req.authScope!);
      res.status(200).json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  }
}
