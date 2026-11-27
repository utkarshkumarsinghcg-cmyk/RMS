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
  validateBody(updateCategorySchema),
  MenuController.updateCategory
);
router.delete(
  '/categories/:id',
  requirePermission(Permissions.MENU_MANAGE),
  MenuController.deleteCategory
);

// Menu Item Routes
router.get('/items', requirePermission(Permissions.MENU_VIEW), MenuController.listItems);
router.get('/ordering', requirePermission(Permissions.MENU_VIEW), MenuController.getOrderingMenu);
router.get('/items/upload-url', requirePermission(Permissions.MENU_MANAGE), MenuController.getSignedUploadUrl);
router.get('/items/:id', requirePermission(Permissions.MENU_VIEW), MenuController.getItemById);
router.post(
  '/items',
  requirePermission(Permissions.MENU_MANAGE),
  validateBody(createMenuItemSchema),
  MenuController.createItem
);
router.patch(
  '/items/:id',
  requirePermission(Permissions.MENU_MANAGE),
  validateBody(updateMenuItemSchema),
  MenuController.updateItem
);
router.patch(
  '/items/:id/availability',
  requirePermission(Permissions.MENU_MANAGE),
  validateBody(updateAvailabilitySchema),
  MenuController.toggleAvailability
);

export { router as menuRouter };
