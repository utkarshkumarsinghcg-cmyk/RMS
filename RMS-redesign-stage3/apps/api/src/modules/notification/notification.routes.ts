import { Router, Request, Response, NextFunction } from 'express';
import { NotificationController } from './notification.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import { listNotificationsQuerySchema, idParamSchema } from '@rms/validators';

const router: Router = Router();

function validate(schema: any, source: 'query' | 'params') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) return next(result.error);
    if (source === 'query') req.query = result.data as any;
    else req.params = result.data as any;
    next();
  };
}

router.use(authenticate);

// Floor staff see (and clear) guest requests for their active branch.
router.get(
  '/',
  requirePermission(Permissions.TABLE_VIEW),
  validate(listNotificationsQuerySchema, 'query'),
  NotificationController.list
);
router.post(
  '/:id/acknowledge',
  requirePermission(Permissions.TABLE_STATUS_UPDATE),
  validate(idParamSchema, 'params'),
  NotificationController.acknowledge
);

export { router as notificationRouter };
