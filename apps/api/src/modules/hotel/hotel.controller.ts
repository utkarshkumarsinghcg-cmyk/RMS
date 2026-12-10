import { Request, Response, NextFunction } from 'express';
import { HotelService } from './hotel.service';
import { AuthScope } from '@rms/types';

export class HotelController {
  /* ==========================================================================
     ROOM TYPES
     ========================================================================== */

  public static async createRoomType(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await HotelService.createRoomType(scope, req.body);
      res.status(201).json({
        success: true,
        message: 'Room type created successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async listRoomTypes(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const query = {
        isActive:
          req.query.isActive !== undefined
            ? req.query.isActive === 'true'
            : undefined,
        search: req.query.search as string | undefined,
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      };
      const result = await HotelService.listRoomTypes(scope, query);
      res.json({
        success: true,
        data: result.items,
        ...(result.meta ? { meta: result.meta } : {}),
      });
    } catch (err) {
      next(err);
    }
  }

  public static async getRoomTypeById(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await HotelService.getRoomTypeById(scope, req.params.id as string);
      res.json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async updateRoomType(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await HotelService.updateRoomType(scope, req.params.id as string, req.body);
      res.json({
        success: true,
        message: 'Room type updated successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async deleteRoomType(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await HotelService.deleteRoomType(scope, req.params.id as string);
      res.json({
        success: true,
        message: data.message,
      });
    } catch (err) {
      next(err);
    }
  }

  /* ==========================================================================
     ROOMS
     ========================================================================== */

  public static async createRoom(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await HotelService.createRoom(scope, req.body);
      res.status(201).json({
        success: true,
        message: 'Room created successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async listRooms(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const query = {
        roomTypeId: req.query.roomTypeId as string | undefined,
        floor: req.query.floor as string | undefined,
        status: req.query.status as any,
        search: req.query.search as string | undefined,
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      };
      const result = await HotelService.listRooms(scope, query);
      res.json({
        success: true,
        data: result.items,
        ...(result.meta ? { meta: result.meta } : {}),
      });
    } catch (err) {
      next(err);
    }
  }

  public static async getRoomById(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await HotelService.getRoomById(scope, req.params.id as string);
      res.json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async updateRoom(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await HotelService.updateRoom(scope, req.params.id as string, req.body);
      res.json({
        success: true,
        message: 'Room updated successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async updateRoomStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const { status, notes } = req.body;
      const data = await HotelService.updateRoomStatus(scope, req.params.id as string, status, notes);
      res.json({
        success: true,
        message: `Room status updated to ${status}`,
        data,
      });
    } catch (err) {
      next(err);
    }
  }
}
