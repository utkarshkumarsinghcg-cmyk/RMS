import { Request, Response, NextFunction } from 'express';
import { BusinessService } from './business.service';
import { ApiResponse } from '@rms/types';

export class BusinessController {
  public static async getCurrent(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const business = await BusinessService.getCurrentBusiness(req.authScope!);
      res.status(200).json({ success: true, data: business });
    } catch (err) {
      next(err);
    }
  }

  public static async updateCurrent(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const business = await BusinessService.updateBusiness(req.body, req.authScope!);
      res.status(200).json({ success: true, data: business });
    } catch (err) {
      next(err);
    }
  }
}
