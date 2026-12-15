import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { PublicController } from './public.controller';
import { publicCreateOrderSchema, publicServiceRequestSchema } from '@rms/validators';
import { AppError } from '../../utils/errors';

const router: Router = Router();

const publicWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError('Too many requests from this table, please wait a moment', 429, 'PUBLIC_RATE_LIMIT'));
  },
});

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

router.get('/venues', PublicController.listVenues);
router.get('/table/:tableId', PublicController.getTableMenu);
router.post(
  '/table/:tableId/orders',
  publicWriteLimiter,
  validateBody(publicCreateOrderSchema),
  PublicController.createTableOrder
);
router.post(
  '/table/:tableId/service-request',
  publicWriteLimiter,
  validateBody(publicServiceRequestSchema),
  PublicController.createServiceRequest
);
router.get('/orders/:orderId', PublicController.getOrderStatus);

export { router as publicRouter };
