import { Request, Response, NextFunction } from 'express';
import { StaffService } from './staff.service';
import { ApiResponse } from '@rms/types';

export class StaffController {
  public static async list(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const staff = await StaffService.listStaff(req.authScope!);
      res.status(200).json({ success: true, data: staff });
    } catch (err) {
      next(err);
    }
  }

  public static async invite(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await StaffService.inviteStaff(req.body, req.authScope!);
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  public static async updateRole(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await StaffService.updateStaffRole(req.params.id as string, req.body, req.authScope!);
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  public static async remove(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await StaffService.removeStaff(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
}
