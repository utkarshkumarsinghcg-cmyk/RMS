import { Router, Request, Response, NextFunction } from 'express';
import { BillingController } from './billing.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import {
  checkoutOrderSchema,
  createPaymentSchema,
  createRefundSchema,
  listInvoicesQuerySchema,
  voidInvoiceSchema,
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

// List & Get Invoices
router.get(
  '/',
  requirePermission(Permissions.INVOICE_VIEW),
  validateQuery(listInvoicesQuerySchema),
  BillingController.list
);

router.get(
  '/:id',
  requirePermission(Permissions.INVOICE_VIEW),
  validateParams(idParamSchema),
  BillingController.getById
);

// Checkout Order -> Invoice
router.post(
  '/checkout/:id',
  requirePermission(Permissions.INVOICE_CREATE),
  validateParams(idParamSchema),
  validateBody(checkoutOrderSchema),
  BillingController.checkout
);

// Record Payment
router.post(
  '/:id/payments',
  requirePermission(Permissions.PAYMENTS_RECORD),
  validateParams(idParamSchema),
  validateBody(createPaymentSchema),
  BillingController.recordPayment
);

// Record Refund
router.post(
  '/:id/refunds',
  requirePermission(Permissions.PAYMENTS_REFUND),
  validateParams(idParamSchema),
  validateBody(createRefundSchema),
  BillingController.refundPayment
);

// Void an unpaid invoice (manager / owner)
router.post(
  '/:id/void',
  requirePermission(Permissions.INVOICE_VOID),
  validateParams(idParamSchema),
  validateBody(voidInvoiceSchema),
  BillingController.voidInvoice
);

export { router as billingRouter };
