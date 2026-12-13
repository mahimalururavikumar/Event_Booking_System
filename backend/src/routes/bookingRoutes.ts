import { Router } from 'express';
import { BookingController } from '../controllers/bookingController';
import { authenticate } from '../middleware/authenticate';

export function createBookingRoutes(bookingController: BookingController): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/me', bookingController.listMyBookings);

  return router;
}
