import { Request, Response, NextFunction } from 'express';
import { HousekeepingService } from './housekeeping.service';
import { AuthScope } from '@rms/types';

export class HousekeepingController {
  public static async createTask(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await HousekeepingService.createTask(scope, req.body);
      res.status(201).json({
        success: true,
        message: 'Housekeeping task created successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async listTasks(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const query = {
        status: req.query.status as any,
        taskType: req.query.taskType as any,
        priority: req.query.priority as any,
        roomId: req.query.roomId as string | undefined,
        assignedTo: req.query.assignedTo as string | undefined,
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      };
      const result = await HousekeepingService.listTasks(scope, query);
      res.json({
        success: true,
        data: result.items,
        ...(result.meta ? { meta: result.meta } : {}),
      });
    } catch (err) {
      next(err);
    }
  }

  public static async getTaskById(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await HousekeepingService.getTaskById(
        scope,
        req.params.id as string
      );
      res.json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async updateTask(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await HousekeepingService.updateTask(
        scope,
        req.params.id as string,
        req.body
      );
      res.json({
        success: true,
        message: 'Task updated successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async transitionStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const { status, notes } = req.body;
      const data = await HousekeepingService.transitionTaskStatus(
        scope,
        req.params.id as string,
        status,
        notes
      );
      res.json({
        success: true,
        message: `Task status updated to ${status}`,
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async getRoomFolio(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await HousekeepingService.getRoomFolio(
        scope,
        req.params.roomId as string
      );
      res.json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }
}
