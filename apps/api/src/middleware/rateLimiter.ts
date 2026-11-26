import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

export const globalRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError('Too many requests, please try again later', 429, 'RATE_LIMIT_EXCEEDED'));
  },
});
