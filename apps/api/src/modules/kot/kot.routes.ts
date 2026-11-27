import { Router, Request, Response, NextFunction } from 'express';
import { KotController } from './kot.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import { updateKotStatusSchema } from '@rms/validators';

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
  requirePermission(Permissions.KITCHEN_VIEW),
  KotController.list
);

router.get(
  '/:id',
  requirePermission(Permissions.KITCHEN_VIEW),
  KotController.getById
);

router.patch(
  '/:id/status',
  requirePermission(Permissions.KITCHEN_STATUS_UPDATE),
  validateBody(updateKotStatusSchema),
  KotController.updateStatus
);

export { router as kotRouter };
