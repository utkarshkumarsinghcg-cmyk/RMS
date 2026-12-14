import { BillingVoidService } from './billing.void.service';
import { Request, Response, NextFunction } from 'express';
import { BillingService } from './billing.service';
import { ApiResponse } from '@rms/types';

export class BillingController {
  public static async checkout(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const invoice = await BillingService.checkoutOrder(
        req.params.id as string,
        req.body,
        req.authScope!
      );
      res.status(201).json({ success: true, data: invoice });
    } catch (err) {
      next(err);
    }
  }

  public static async recordPayment(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const payment = await BillingService.recordPayment(
        req.params.id as string,
        req.body,
        req.authScope!
      );
      res.status(201).json({ success: true, data: payment });
    } catch (err) {
      next(err);
    }
  }

  public static async refundPayment(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const refund = await BillingService.refundPayment(
        req.params.id as string,
        req.body,
        req.authScope!
      );
      res.status(201).json({ success: true, data: refund });
    } catch (err) {
      next(err);
    }
  }

  public static async list(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await BillingService.listInvoices(req.authScope!, {
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        status: req.query.status as any,
        orderId: req.query.orderId as string,
        search: req.query.search as string,
      });
      res.status(200).json({ success: true, data: result.invoices, meta: result.meta });
    } catch (err) {
      next(err);
    }
  }

  public static async getById(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const invoice = await BillingService.getInvoiceById(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: invoice });
    } catch (err) {
      next(err);
    }
  }

  public static async voidInvoice(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const invoice = await BillingVoidService.voidInvoice(req.params.id as string, req.body, req.authScope!);
      res.status(200).json({ success: true, data: invoice });
    } catch (err) {
      next(err);
    }
  }
}
