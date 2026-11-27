import { Router, Request, Response, NextFunction } from 'express';
import { AuthController } from './auth.controller';
import { authenticate } from '../../middleware/auth';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  switchBranchSchema,
} from '@rms/validators';
import rateLimit from 'express-rate-limit';
import { AppError } from '../../utils/errors';

const router: Router = Router();

// Strict rate limiter for auth sensitive endpoints (login, forgot password)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 mins
  max: 20, // 20 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError('Too many login attempts, please try again in 15 minutes', 429, 'AUTH_RATE_LIMIT'));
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

router.post('/register', validateBody(registerSchema), AuthController.register);
router.post('/login', authLimiter, validateBody(loginSchema), AuthController.login);
router.post('/logout', AuthController.logout);
router.post('/refresh', validateBody(refreshTokenSchema), AuthController.refresh);
router.get('/me', authenticate, AuthController.getMe);
router.post('/switch-branch', authenticate, validateBody(switchBranchSchema), AuthController.switchBranch);
router.post('/forgot-password', authLimiter, validateBody(forgotPasswordSchema), AuthController.forgotPassword);
router.post('/reset-password', validateBody(resetPasswordSchema), AuthController.resetPassword);

export { router as authRouter };
