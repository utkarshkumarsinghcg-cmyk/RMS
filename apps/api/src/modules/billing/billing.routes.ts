import { Router, Request, Response, NextFunction } from 'express';
import { BillingController } from './billing.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import {
  checkoutOrderSchema,
  createPaymentSchema,
  createRefundSchema,
  listInvoicesQuerySchema,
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

router.use(authenticate);

// List & Get Invoices
router.get(
  '/',
  validateQuery(listInvoicesQuerySchema),
  BillingController.list
);

router.get(
  '/:id',
  BillingController.getById
);

// Checkout Order -> Invoice
router.post(
  '/checkout/:id',
  requirePermission(Permissions.INVOICE_CREATE),
  validateBody(checkoutOrderSchema),
  BillingController.checkout
);

// Record Payment
router.post(
  '/:id/payments',
  requirePermission(Permissions.PAYMENTS_RECORD),
  validateBody(createPaymentSchema),
  BillingController.recordPayment
);

// Record Refund
router.post(
  '/:id/refunds',
  requirePermission(Permissions.PAYMENTS_REFUND),
  validateBody(createRefundSchema),
  BillingController.refundPayment
);

export { router as billingRouter };
