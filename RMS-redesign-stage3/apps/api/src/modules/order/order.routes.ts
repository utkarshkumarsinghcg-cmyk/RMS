import { Router, Request, Response, NextFunction } from 'express';
import { OrderController } from './order.controller';
import { BillingController } from '../billing/billing.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  checkoutOrderSchema,
  listOrdersQuerySchema,
  applyOrderDiscountSchema,
  removeOrderDiscountSchema,
  idParamSchema,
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

function validateQuery(schema: any) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(result.error);
    }
    req.query = result.data as any;
    next();
  };
}

function validateParams(schema: any) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      return next(result.error);
    }
    req.params = result.data;
    next();
  };
}

router.use(authenticate);

router.get(
  '/',
  requirePermission(Permissions.ORDERS_VIEW),
  validateQuery(listOrdersQuerySchema),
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
  validateParams(idParamSchema),
  OrderController.getById
);

router.patch(
  '/:id/status',
  requirePermission(Permissions.ORDERS_UPDATE),
  validateParams(idParamSchema),
  validateBody(updateOrderStatusSchema),
  OrderController.updateStatus
);

// Sunday 12: Checkout order into an invoice
router.post(
  '/:id/checkout',
  requirePermission(Permissions.INVOICE_CREATE),
  validateParams(idParamSchema),
  validateBody(checkoutOrderSchema),
  BillingController.checkout
);

// Discounts: cashiers may apply up to DISCOUNT_APPROVAL_THRESHOLD_PERCENT; above that the service
// additionally requires `orders.discount.approve`.
router.post(
  '/:id/discount',
  requirePermission(Permissions.ORDERS_DISCOUNT_APPLY),
  validateParams(idParamSchema),
  validateBody(applyOrderDiscountSchema),
  OrderController.applyDiscount
);

router.post(
  '/:id/discount/remove',
  requirePermission(Permissions.ORDERS_DISCOUNT_APPLY),
  validateParams(idParamSchema),
  validateBody(removeOrderDiscountSchema),
  OrderController.removeDiscount
);

export { router as orderRouter };
