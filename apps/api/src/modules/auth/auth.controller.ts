import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';
import { ApiResponse } from '@rms/types';
import { env } from '../../config/env';

export class AuthController {
  private static setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
    res.cookie('access_token', accessToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000, // 15 mins
    });

    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth/refresh',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
  }

  public static async register(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await AuthService.register(req.body);
      AuthController.setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);

      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async login(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await AuthService.login(req.body);
      AuthController.setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async logout(_req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      res.clearCookie('access_token');
      res.clearCookie('refresh_token', { path: '/api/v1/auth/refresh' });

      res.status(200).json({
        success: true,
        data: { message: 'Successfully signed out' },
      });
    } catch (err) {
      next(err);
    }
  }

  public static async refresh(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const token = req.body.refreshToken || req.cookies?.refresh_token;
      const result = await AuthService.refreshToken(token);

      res.cookie('access_token', result.accessToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 15 * 60 * 1000,
      });

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async getMe(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await AuthService.getMe(req.authScope!);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async forgotPassword(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await AuthService.forgotPassword(req.body.email);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async resetPassword(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await AuthService.resetPassword(req.body.token, req.body.newPassword);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async switchBranch(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await AuthService.switchBranch(req.authScope!.userId, req.body.branchId);

      res.cookie('access_token', result.accessToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 15 * 60 * 1000,
      });

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
}
