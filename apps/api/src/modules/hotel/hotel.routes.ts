import { Router, Request, Response, NextFunction } from 'express';
import { HotelController } from './hotel.controller';
import { ReservationController } from './reservation.controller';
import { HousekeepingController } from './housekeeping.controller';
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
  createGuestSchema,
  updateGuestSchema,
  listGuestsQuerySchema,
  createReservationSchema,
  checkInReservationSchema,
  checkOutReservationSchema,
  checkAvailabilityQuerySchema,
  listReservationsQuerySchema,
  createHousekeepingTaskSchema,
  updateHousekeepingTaskSchema,
  transitionHousekeepingTaskStatusSchema,
  listHousekeepingTasksQuerySchema,
  idParamSchema,
  roomIdParamSchema,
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
  validateParams(idParamSchema),
  HotelController.getRoomTypeById
);

router.patch(
  '/room-types/:id',
  requirePermission(Permissions.ROOMS_MANAGE),
  validateParams(idParamSchema),
  validateBody(updateRoomTypeSchema),
  HotelController.updateRoomType
);

router.delete(
  '/room-types/:id',
  requirePermission(Permissions.ROOMS_MANAGE),
  validateParams(idParamSchema),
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
  validateParams(idParamSchema),
  HotelController.getRoomById
);

router.patch(
  '/rooms/:id/status',
  requirePermission(Permissions.ROOM_STATUS_UPDATE),
  validateParams(idParamSchema),
  validateBody(updateRoomStatusSchema),
  HotelController.updateRoomStatus
);

router.patch(
  '/rooms/:id',
  requirePermission(Permissions.ROOMS_MANAGE),
  validateParams(idParamSchema),
  validateBody(updateRoomSchema),
  HotelController.updateRoom
);

/* ==========================================================================
   GUESTS ENDPOINTS (Sunday 19, Release 2)
   ========================================================================== */
router.get(
  '/guests',
  requirePermission(Permissions.GUESTS_MANAGE),
  validateQuery(listGuestsQuerySchema),
  ReservationController.listGuests
);

router.post(
  '/guests',
  requirePermission(Permissions.GUESTS_MANAGE),
  validateBody(createGuestSchema),
  ReservationController.createGuest
);

router.get(
  '/guests/:id',
  requirePermission(Permissions.GUESTS_MANAGE),
  validateParams(idParamSchema),
  ReservationController.getGuestById
);

router.patch(
  '/guests/:id',
  requirePermission(Permissions.GUESTS_MANAGE),
  validateParams(idParamSchema),
  validateBody(updateGuestSchema),
  ReservationController.updateGuest
);

/* ==========================================================================
   HOTEL AVAILABILITY ENGINE (Sunday 19, Release 2)
   ========================================================================== */
router.get(
  '/availability',
  requirePermission(Permissions.RESERVATIONS_VIEW),
  validateQuery(checkAvailabilityQuerySchema),
  ReservationController.checkAvailability
);

/* ==========================================================================
   RESERVATIONS LIFECYCLE ENDPOINTS (Sunday 19, Release 2)
   ========================================================================== */
router.get(
  '/reservations',
  requirePermission(Permissions.RESERVATIONS_VIEW),
  validateQuery(listReservationsQuerySchema),
  ReservationController.listReservations
);

router.post(
  '/reservations',
  requirePermission(Permissions.RESERVATIONS_MANAGE),
  validateBody(createReservationSchema),
  ReservationController.createReservation
);

router.get(
  '/reservations/:id',
  requirePermission(Permissions.RESERVATIONS_VIEW),
  validateParams(idParamSchema),
  ReservationController.getReservationById
);

router.post(
  '/reservations/:id/check-in',
  requirePermission(Permissions.RESERVATIONS_MANAGE),
  validateParams(idParamSchema),
  validateBody(checkInReservationSchema),
  ReservationController.checkIn
);

router.post(
  '/reservations/:id/check-out',
  requirePermission(Permissions.RESERVATIONS_MANAGE),
  validateParams(idParamSchema),
  validateBody(checkOutReservationSchema),
  ReservationController.checkOut
);

router.post(
  '/reservations/:id/cancel',
  requirePermission(Permissions.RESERVATIONS_MANAGE),
  validateParams(idParamSchema),
  ReservationController.cancel
);

/* ==========================================================================
   HOUSEKEEPING MANAGEMENT ENDPOINTS (Sunday 20, Release 2)
   ========================================================================== */
router.get(
  '/housekeeping/tasks',
  requirePermission(Permissions.HOUSEKEEPING_MANAGE),
  validateQuery(listHousekeepingTasksQuerySchema),
  HousekeepingController.listTasks
);

router.post(
  '/housekeeping/tasks',
  requirePermission(Permissions.HOUSEKEEPING_MANAGE),
  validateBody(createHousekeepingTaskSchema),
  HousekeepingController.createTask
);

router.get(
  '/housekeeping/tasks/:id',
  requirePermission(Permissions.HOUSEKEEPING_MANAGE),
  validateParams(idParamSchema),
  HousekeepingController.getTaskById
);

router.patch(
  '/housekeeping/tasks/:id',
  requirePermission(Permissions.HOUSEKEEPING_MANAGE),
  validateParams(idParamSchema),
  validateBody(updateHousekeepingTaskSchema),
  HousekeepingController.updateTask
);

router.patch(
  '/housekeeping/tasks/:id/status',
  requirePermission(Permissions.HOUSEKEEPING_MANAGE),
  validateParams(idParamSchema),
  validateBody(transitionHousekeepingTaskStatusSchema),
  HousekeepingController.transitionStatus
);

/* ==========================================================================
   ROOM SERVICE & ROOM FOLIO (Sunday 20, Release 2)
   ========================================================================== */
router.get(
  '/rooms/:roomId/folio',
  requirePermission(Permissions.ROOMS_VIEW),
  validateParams(roomIdParamSchema),
  HousekeepingController.getRoomFolio
);

export const hotelRouter: Router = router;
