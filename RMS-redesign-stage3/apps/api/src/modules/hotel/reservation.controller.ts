import { Request, Response, NextFunction } from 'express';
import { ReservationService } from './reservation.service';
import { AuthScope } from '@rms/types';

export class ReservationController {
  /* ==========================================================================
     GUESTS
     ========================================================================== */

  public static async createGuest(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await ReservationService.createOrFindGuest(scope, req.body);
      res.status(201).json({
        success: true,
        message: 'Guest profile saved successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async listGuests(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const query = {
        search: req.query.search as string | undefined,
        vipStatus:
          req.query.vipStatus !== undefined ? req.query.vipStatus === 'true' : undefined,
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      };
      const result = await ReservationService.listGuests(scope, query);
      res.json({
        success: true,
        data: result.items,
        ...(result.meta ? { meta: result.meta } : {}),
      });
    } catch (err) {
      next(err);
    }
  }

  public static async getGuestById(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await ReservationService.getGuestById(scope, req.params.id as string);
      res.json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async updateGuest(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await ReservationService.updateGuest(
        scope,
        req.params.id as string,
        req.body
      );
      res.json({
        success: true,
        message: 'Guest updated successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  /* ==========================================================================
     AVAILABILITY
     ========================================================================== */

  public static async checkAvailability(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await ReservationService.checkAvailability(scope, {
        checkInDate: req.query.checkInDate as string,
        checkOutDate: req.query.checkOutDate as string,
        roomTypeId: req.query.roomTypeId as string | undefined,
      });
      res.json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  /* ==========================================================================
     RESERVATIONS
     ========================================================================== */

  public static async createReservation(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await ReservationService.createReservation(scope, req.body);
      res.status(201).json({
        success: true,
        message: 'Reservation booked successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async listReservations(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const query = {
        status: req.query.status as any,
        roomTypeId: req.query.roomTypeId as string | undefined,
        roomId: req.query.roomId as string | undefined,
        startDate: req.query.startDate as string | undefined,
        endDate: req.query.endDate as string | undefined,
        search: req.query.search as string | undefined,
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      };
      const result = await ReservationService.listReservations(scope, query);
      res.json({
        success: true,
        data: result.items,
        ...(result.meta ? { meta: result.meta } : {}),
      });
    } catch (err) {
      next(err);
    }
  }

  public static async getReservationById(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await ReservationService.getReservationById(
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

  public static async checkIn(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await ReservationService.checkIn(
        scope,
        req.params.id as string,
        req.body
      );
      res.json({
        success: true,
        message: 'Guest checked in successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async checkOut(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await ReservationService.checkOut(
        scope,
        req.params.id as string,
        req.body
      );
      res.json({
        success: true,
        message: 'Guest checked out successfully. Room marked dirty for housekeeping.',
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  public static async cancel(req: Request, res: Response, next: NextFunction) {
    try {
      const scope = req.authScope as AuthScope;
      const data = await ReservationService.cancelReservation(
        scope,
        req.params.id as string,
        req.body.reason
      );
      res.json({
        success: true,
        message: 'Reservation cancelled',
        data,
      });
    } catch (err) {
      next(err);
    }
  }
}
