import { Router, Request, Response, NextFunction } from 'express';
import { HotelController } from './hotel.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import {
  createRoomTypeSchema,
  updateRoomTypeSchema,
  listRoomTypesQuerySchema,
  createRoomSchema,
  updateRoomSchema,
  updateRoomStatusSchema,
  listRoomsQuerySchema,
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
    req.query = result.data;
    next();
  };
}

router.use(authenticate);

/* ==========================================================================
   ROOM TYPES ENDPOINTS
   ========================================================================== */
router.get(
  '/room-types',
  requirePermission(Permissions.ROOMS_VIEW),
  validateQuery(listRoomTypesQuerySchema),
  HotelController.listRoomTypes
);

router.post(
  '/room-types',
  requirePermission(Permissions.ROOMS_MANAGE),
  validateBody(createRoomTypeSchema),
  HotelController.createRoomType
);

router.get(
  '/room-types/:id',
  requirePermission(Permissions.ROOMS_VIEW),
  HotelController.getRoomTypeById
);

router.patch(
  '/room-types/:id',
  requirePermission(Permissions.ROOMS_MANAGE),
  validateBody(updateRoomTypeSchema),
  HotelController.updateRoomType
);

router.delete(
  '/room-types/:id',
  requirePermission(Permissions.ROOMS_MANAGE),
  HotelController.deleteRoomType
);

/* ==========================================================================
   ROOMS ENDPOINTS
   ========================================================================== */
router.get(
  '/rooms',
  requirePermission(Permissions.ROOMS_VIEW),
  validateQuery(listRoomsQuerySchema),
  HotelController.listRooms
);

router.post(
  '/rooms',
  requirePermission(Permissions.ROOMS_MANAGE),
  validateBody(createRoomSchema),
  HotelController.createRoom
);

router.get(
  '/rooms/:id',
  requirePermission(Permissions.ROOMS_VIEW),
  HotelController.getRoomById
);

router.patch(
  '/rooms/:id/status',
  requirePermission(Permissions.ROOM_STATUS_UPDATE),
  validateBody(updateRoomStatusSchema),
  HotelController.updateRoomStatus
);

router.patch(
  '/rooms/:id',
  requirePermission(Permissions.ROOMS_MANAGE),
  validateBody(updateRoomSchema),
  HotelController.updateRoom
);

export const hotelRouter: Router = router;
