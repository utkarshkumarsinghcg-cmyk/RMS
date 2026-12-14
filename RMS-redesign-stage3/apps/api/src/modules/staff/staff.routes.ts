import { Router, Request, Response, NextFunction } from 'express';
import { StaffController } from './staff.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import { inviteStaffSchema, updateStaffRoleSchema, attendanceCheckOutSchema,
  closeAttendanceSchema,
  checkInAttendanceSchema, listAttendanceQuerySchema, idParamSchema } from '@rms/validators';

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

// Authenticated & tenant-scoped attendance routes
router.post(
  '/attendance/check-in',
  requirePermission(Permissions.STAFF_ATTENDANCE_MANAGE),
  validateBody(checkInAttendanceSchema),
  StaffController.checkIn
);
router.post(
  '/attendance/check-out',
  requirePermission(Permissions.STAFF_ATTENDANCE_MANAGE),
  validateBody(attendanceCheckOutSchema),
  StaffController.checkOut
);
// Manager closes a colleague's forgotten shift (service also requires staff.view)
router.post(
  '/attendance/:id/close',
  requirePermission(Permissions.STAFF_ATTENDANCE_MANAGE),
  validateParams(idParamSchema),
  validateBody(closeAttendanceSchema),
  StaffController.closeShift
);
router.get(
  '/attendance',
  requirePermission(Permissions.STAFF_ATTENDANCE_VIEW),
  validateQuery(listAttendanceQuerySchema),
  StaffController.listAttendance
);

router.get('/', requirePermission(Permissions.STAFF_VIEW), StaffController.list);
router.post('/invite', requirePermission(Permissions.STAFF_INVITE), validateBody(inviteStaffSchema), StaffController.invite);
router.patch('/:id/role', requirePermission(Permissions.STAFF_UPDATE_ROLE), validateParams(idParamSchema), validateBody(updateStaffRoleSchema), StaffController.updateRole);
router.delete('/:id', requirePermission(Permissions.STAFF_REMOVE), validateParams(idParamSchema), StaffController.remove);

export { router as staffRouter };
