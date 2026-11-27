import { Router, Request, Response, NextFunction } from 'express';
import { OrderController } from './order.controller';
import { BillingController } from '../billing/billing.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  checkoutOrderSchema,
} from '@rms/validators';

const router: Router = Router();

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

router.use(authenticate);

router.get(
  '/',
  requirePermission(Permissions.ORDERS_VIEW),
  OrderController.list
);

router.post(
  '/',
  requirePermission(Permissions.ORDERS_CREATE),
  validateBody(createOrderSchema),
  OrderController.create
);

router.get(
  '/:id',
  requirePermission(Permissions.ORDERS_VIEW),
  OrderController.getById
);

router.patch(
  '/:id/status',
  requirePermission(Permissions.ORDERS_UPDATE),
  validateBody(updateOrderStatusSchema),
  OrderController.updateStatus
);

// Sunday 12: Checkout order into an invoice
router.post(
  '/:id/checkout',
  requirePermission(Permissions.INVOICE_CREATE),
  validateBody(checkoutOrderSchema),
  BillingController.checkout
);

export { router as orderRouter };
