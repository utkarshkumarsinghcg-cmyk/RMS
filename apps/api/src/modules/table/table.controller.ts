import { Request, Response, NextFunction } from 'express';
import { TableService } from './table.service';
import { ApiResponse } from '@rms/types';

export class TableController {
  public static async list(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const tables = await TableService.listTables(req.authScope!, req.query.floor as string);
      res.status(200).json({ success: true, data: tables });
    } catch (err) {
      next(err);
    }
  }

  public static async getById(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const table = await TableService.getTableById(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: table });
    } catch (err) {
      next(err);
    }
  }

  public static async create(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const table = await TableService.createTable(req.body, req.authScope!);
      res.status(201).json({ success: true, data: table });
    } catch (err) {
      next(err);
    }
  }

  public static async update(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const table = await TableService.updateTable(req.params.id as string, req.body, req.authScope!);
      res.status(200).json({ success: true, data: table });
    } catch (err) {
      next(err);
    }
  }

  public static async updateStatus(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await TableService.updateStatus(
        req.params.id as string,
        req.body.status,
        req.authScope!
      );
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  public static async delete(req: Request, res: Response<ApiResponse>, next: NextFunction) {
    try {
      const result = await TableService.deleteTable(req.params.id as string, req.authScope!);
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
}
