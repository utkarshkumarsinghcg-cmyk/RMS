import { Router, Request, Response, NextFunction } from 'express';
import { AuditController } from './audit.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import { listAuditLogsQuerySchema } from '@rms/validators';

const router: Router = Router();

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
router.get('/', requirePermission(Permissions.AUDIT_VIEW), validateQuery(listAuditLogsQuerySchema), AuditController.list);

export { router as auditRouter };
