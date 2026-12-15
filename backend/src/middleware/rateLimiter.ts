import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

const effectiveGlobalMax =
  process.env.RATE_LIMIT_MAX !== undefined
    ? env.RATE_LIMIT_MAX
    : env.NODE_ENV === 'production'
    ? 600
    : 10000;

export const globalRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: effectiveGlobalMax,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health' || req.path === '/api/v1/health',
  handler: (_req, _res, next) => {
    next(new AppError('Too many requests, please try again later', 429, 'RATE_LIMIT_EXCEEDED'));
  },
});
