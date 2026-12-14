import { Router, Request, Response, NextFunction } from 'express';
import { BusinessController } from './business.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import { updateBusinessSchema } from '@rms/validators';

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

router.get('/current', BusinessController.getCurrent);
router.patch(
  '/current',
  requirePermission(Permissions.BUSINESS_UPDATE),
  validateBody(updateBusinessSchema),
  BusinessController.updateCurrent
);

export { router as businessRouter };
