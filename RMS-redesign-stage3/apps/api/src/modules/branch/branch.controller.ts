import { Request, Response, NextFunction } from 'express';
import { BranchService } from './branch.service';
import { ApiResponse } from '@rms/types';
import { env } from '../../config/env';

export class BranchController {
  public static async list(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const branches = await BranchService.listBranches(req.authScope!);
      res.status(200).json({ success: true, data: branches });
    } catch (err) {
      next(err);
    }
  }

  public static async getById(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const branch = await BranchService.getBranchById(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: branch });
    } catch (err) {
      next(err);
    }
  }

  public static async create(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const branch = await BranchService.createBranch(req.body, req.authScope!);
      res.status(201).json({ success: true, data: branch });
    } catch (err) {
      next(err);
    }
  }

  public static async update(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const branch = await BranchService.updateBranch(req.params.id as string, req.body, req.authScope!);
      res.status(200).json({ success: true, data: branch });
    } catch (err) {
      next(err);
    }
  }

  public static async switchBranch(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await BranchService.switchActiveBranch(req.body.branchId, req.authScope!);

      // Also refresh cookies for web clients
      res.cookie('access_token', result.accessToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 15 * 60 * 1000,
      });
      res.cookie('refresh_token', result.refreshToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/api/v1/auth/refresh',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
}
