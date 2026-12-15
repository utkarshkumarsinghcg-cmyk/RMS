import { Router, Request, Response, NextFunction } from 'express';
import { KotController } from './kot.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import { updateKotStatusSchema, listKotQuerySchema, idParamSchema } from '@rms/validators';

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
  requirePermission(Permissions.KITCHEN_VIEW),
  validateQuery(listKotQuerySchema),
  KotController.list
);

router.get(
  '/:id',
  requirePermission(Permissions.KITCHEN_VIEW),
  validateParams(idParamSchema),
  KotController.getById
);

router.patch(
  '/:id/status',
  requirePermission(Permissions.KITCHEN_STATUS_UPDATE),
  validateParams(idParamSchema),
  validateBody(updateKotStatusSchema),
  KotController.updateStatus
);

export { router as kotRouter };
