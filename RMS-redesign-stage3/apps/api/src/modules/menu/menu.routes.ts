import { Router, Request, Response, NextFunction } from 'express';
import { MenuController } from './menu.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import {
  createCategorySchema,
  updateCategorySchema,
  createMenuItemSchema,
  updateMenuItemSchema,
  updateAvailabilitySchema,
  listMenuItemsQuerySchema,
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

// Category Routes
router.get('/categories', requirePermission(Permissions.MENU_VIEW), MenuController.listCategories);
router.post(
  '/categories',
  requirePermission(Permissions.MENU_MANAGE),
  validateBody(createCategorySchema),
  MenuController.createCategory
);
router.patch(
  '/categories/:id',
  requirePermission(Permissions.MENU_MANAGE),
  validateParams(idParamSchema),
  validateBody(updateCategorySchema),
  MenuController.updateCategory
);
router.delete(
  '/categories/:id',
  requirePermission(Permissions.MENU_MANAGE),
  validateParams(idParamSchema),
  MenuController.deleteCategory
);

// Menu Item Routes
router.get('/items', requirePermission(Permissions.MENU_VIEW), validateQuery(listMenuItemsQuerySchema), MenuController.listItems);
router.get('/ordering', requirePermission(Permissions.MENU_VIEW), MenuController.getOrderingMenu);
router.get('/items/upload-url', requirePermission(Permissions.MENU_MANAGE), MenuController.getSignedUploadUrl);
router.get('/items/:id', requirePermission(Permissions.MENU_VIEW), validateParams(idParamSchema), MenuController.getItemById);
router.post(
  '/items',
  requirePermission(Permissions.MENU_MANAGE),
  validateBody(createMenuItemSchema),
  MenuController.createItem
);
router.patch(
  '/items/:id',
  requirePermission(Permissions.MENU_MANAGE),
  validateParams(idParamSchema),
  validateBody(updateMenuItemSchema),
  MenuController.updateItem
);
router.patch(
  '/items/:id/availability',
  requirePermission(Permissions.MENU_MANAGE),
  validateParams(idParamSchema),
  validateBody(updateAvailabilitySchema),
  MenuController.toggleAvailability
);
router.delete(
  '/items/:id',
  requirePermission(Permissions.MENU_MANAGE),
  validateParams(idParamSchema),
  MenuController.deleteItem
);

export { router as menuRouter };
