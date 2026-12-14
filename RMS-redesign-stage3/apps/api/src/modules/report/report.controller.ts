import { Request, Response, NextFunction } from 'express';
import { ReportService } from './report.service';

export const ReportController = {
  async getSalesReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scope = req.authScope!;
      const report = await ReportService.getSalesReport(scope, req.query as any);
      res.json({
        success: true,
        data: report,
      });
    } catch (err) {
      next(err);
    }
  },

  async getDashboardKpi(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scope = req.authScope!;
      const kpis = await ReportService.getDashboardKpi(scope, req.query as any);
      res.json({
        success: true,
        data: kpis,
      });
    } catch (err) {
      next(err);
    }
  },
};
