import { NextFunction, Request, Response } from 'express';
import { BookingService } from '../services/bookingService';
import { BookTicketsBody } from '../validators/bookingSchemas';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user!.id;
      const eventId = String(req.params.id);
      const { tickets } = req.body as BookTicketsBody;
      const booking = await this.bookingService.book(userId, eventId, tickets);
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  };

  listMyBookings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user!.id;
      const bookings = await this.bookingService.listMyBookings(userId);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  };

  cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user!.id;
      const bookingId = String(req.params.id);
      const booking = await this.bookingService.cancel(userId, bookingId);
      res.status(200).json({ booking });
    } catch (err) {
      next(err);
    }
  };
}
