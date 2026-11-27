import { Router, Request, Response, NextFunction } from 'express';
import { ReportController } from './report.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import { salesReportQuerySchema, dashboardKpiQuerySchema } from '@rms/validators';

const router = Router();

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
router.use(requirePermission(Permissions.REPORTS_SALES_VIEW));

// Sales Reports & KPIs (Sunday 17)
router.get(
  '/sales',
  validateQuery(salesReportQuerySchema),
  ReportController.getSalesReport
);

router.get(
  '/dashboard-kpi',
  validateQuery(dashboardKpiQuerySchema),
  ReportController.getDashboardKpi
);

export const reportRouter: Router = router;
