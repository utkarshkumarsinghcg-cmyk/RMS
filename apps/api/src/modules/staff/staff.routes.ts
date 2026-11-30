import { Router, Request, Response, NextFunction } from 'express';
import { StaffController } from './staff.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import { inviteStaffSchema, updateStaffRoleSchema } from '@rms/validators';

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

// Attendance routes (open or authenticated)
router.post('/attendance/check-in', StaffController.checkIn);
router.get('/attendance', StaffController.listAttendance);

router.use(authenticate);

router.get('/', StaffController.list);
router.post('/invite', requirePermission(Permissions.STAFF_INVITE), validateBody(inviteStaffSchema), StaffController.invite);
router.patch('/:id/role', requirePermission(Permissions.STAFF_UPDATE_ROLE), validateBody(updateStaffRoleSchema), StaffController.updateRole);
router.delete('/:id', requirePermission(Permissions.STAFF_REMOVE), StaffController.remove);

export { router as staffRouter };
