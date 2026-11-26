import { Request, Response, NextFunction } from 'express';
import { HealthService } from './health.service';
import { ApiResponse } from '@rms/types';

export class HealthController {
  public static checkHealth(
    _req: Request,
    res: Response<ApiResponse<ReturnType<typeof HealthService.getHealth>>>,
    _next: NextFunction
  ): void {
    const health = HealthService.getHealth();
    const statusCode = health.database.connected ? 200 : 503;

    res.status(statusCode).json({
      success: true,
      data: health,
    });
  }
}
