import { Router } from 'express';
import { BookingController } from '../controllers/bookingController';
import { authenticate } from '../middleware/authenticate';
import { validate } from '../middleware/validate';
import { eventIdParamSchema } from '../validators/eventSchemas';

export function createBookingRoutes(bookingController: BookingController): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/me', bookingController.listMyBookings);
  router.post('/:id/cancel', validate({ params: eventIdParamSchema }), bookingController.cancel);

  return router;
}
