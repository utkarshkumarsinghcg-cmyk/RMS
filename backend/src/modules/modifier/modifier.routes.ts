import { Router, Request, Response, NextFunction } from 'express';
import { ModifierController } from './modifier.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import {
  createModifierGroupSchema,
  updateModifierGroupSchema,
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

router.get(
  '/',
  requirePermission(Permissions.MENU_VIEW),
  ModifierController.list
);

router.post(
  '/',
  requirePermission(Permissions.MENU_MANAGE),
  validateBody(createModifierGroupSchema),
  ModifierController.create
);

router.get(
  '/:id',
  requirePermission(Permissions.MENU_VIEW),
  validateParams(idParamSchema),
  ModifierController.getById
);

router.patch(
  '/:id',
  requirePermission(Permissions.MENU_MANAGE),
  validateParams(idParamSchema),
  validateBody(updateModifierGroupSchema),
  ModifierController.update
);

router.delete(
  '/:id',
  requirePermission(Permissions.MENU_MANAGE),
  validateParams(idParamSchema),
  ModifierController.delete
);

export { router as modifierRouter };
