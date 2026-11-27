import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { ApiErrorResponse } from '@rms/types';
import { AppError } from '../utils/errors';
import { env } from '../config/env';

export function errorHandler(
  err: Error | AppError | ZodError,
  _req: Request,
  res: Response<ApiErrorResponse>,
  _next: NextFunction
): void {
  // 1. Zod Validation Errors
  if (err instanceof ZodError || (err as any).name === 'ZodError' || 'issues' in err) {
    const issues = (err as any).errors || (err as any).issues || [];
    const formattedDetails = issues.map((e: any) => ({
      field: Array.isArray(e.path) ? e.path.join('.') : String(e.path || ''),
      message: e.message,
      code: e.code,
    }));

    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request input parameters or body',
        details: formattedDetails,
      },
    });
    return;
  }

  // 2. Custom AppError
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    });
    return;
  }

  // 3. Unexpected Server Errors
  console.error('[Unhandled Server Error]:', err);

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: env.NODE_ENV === 'production' ? 'An unexpected internal error occurred' : err.message,
      details: env.NODE_ENV !== 'production' ? err.stack : undefined,
    },
  });
}
