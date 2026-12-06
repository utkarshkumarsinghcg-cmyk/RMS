import { Router, Request, Response, NextFunction } from 'express';
import { TableController } from './table.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import {
  createTableSchema,
  updateTableSchema,
  updateTableStatusSchema,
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

router.get('/', requirePermission(Permissions.TABLE_VIEW), TableController.list);
router.post(
  '/',
  requirePermission(Permissions.TABLE_MANAGE),
  validateBody(createTableSchema),
  TableController.create
);
router.get('/:id', requirePermission(Permissions.TABLE_VIEW), validateParams(idParamSchema), TableController.getById);
router.patch(
  '/:id/status',
  requirePermission(Permissions.TABLE_STATUS_UPDATE),
  validateParams(idParamSchema),
  validateBody(updateTableStatusSchema),
  TableController.updateStatus
);
router.patch(
  '/:id',
  requirePermission(Permissions.TABLE_MANAGE),
  validateParams(idParamSchema),
  validateBody(updateTableSchema),
  TableController.update
);
router.delete(
  '/:id',
  requirePermission(Permissions.TABLE_MANAGE),
  validateParams(idParamSchema),
  TableController.delete
);

export { router as tableRouter };
