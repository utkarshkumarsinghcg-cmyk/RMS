import { Router, Request, Response, NextFunction } from 'express';
import { AuthController } from './auth.controller';
import { authenticate } from '../../middleware/auth';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  acceptInviteSchema,
  switchBranchSchema,
} from '@rms/validators';
import rateLimit from 'express-rate-limit';
import { AppError } from '../../utils/errors';
import { env } from '../../config/env';

const router: Router = Router();

// Strict rate limiter for auth sensitive endpoints (penalizes failed attempts, generous in local dev)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 mins
  max: env.NODE_ENV === 'production' ? 30 : 500,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError('Too many login attempts, please try again in 15 minutes', 429, 'AUTH_RATE_LIMIT'));
  },
});

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'production' ? 120 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError('Too many session refresh requests, please try again shortly', 429, 'REFRESH_RATE_LIMIT'));
  },
});

// Middleware to validate Zod schema against request body
function validateBody(schema: any) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(result.error);
    }
    req.body = result.data;
    next();
  };
}

// Allow empty body when browser authenticates via HttpOnly refresh_token cookie.
function validateOptionalRefreshBody(req: Request, _res: Response, next: NextFunction) {
  if (!req.body?.refreshToken && req.cookies?.refresh_token) {
    return next();
  }
  const result = refreshTokenSchema.safeParse(req.body);
  if (!result.success) {
    return next(result.error);
  }
  req.body = result.data;
  next();
}

router.post('/register', authLimiter, validateBody(registerSchema), AuthController.register);
router.post('/login', authLimiter, validateBody(loginSchema), AuthController.login);
router.post('/logout', AuthController.logout);
router.post('/refresh', refreshLimiter, validateOptionalRefreshBody, AuthController.refresh);
router.get('/me', authenticate, AuthController.getMe);
router.post('/switch-branch', authenticate, validateBody(switchBranchSchema), AuthController.switchBranch);
router.post('/forgot-password', authLimiter, validateBody(forgotPasswordSchema), AuthController.forgotPassword);
router.post('/reset-password', authLimiter, validateBody(resetPasswordSchema), AuthController.resetPassword);
router.post('/accept-invite', authLimiter, validateBody(acceptInviteSchema), AuthController.acceptInvite);

export { router as authRouter };
