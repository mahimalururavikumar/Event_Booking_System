import { Router } from 'express';
import { EventController } from '../controllers/eventController';
import { BookingController } from '../controllers/bookingController';
import { authenticate } from '../middleware/authenticate';
import { requireAdmin } from '../middleware/requireAdmin';
import { validate } from '../middleware/validate';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/eventSchemas';
import { bookTicketsSchema } from '../validators/bookingSchemas';

export function createEventRoutes(
  eventController: EventController,
  bookingController: BookingController,
): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/', eventController.listUpcoming);
  // Registered before any /:id routes so 'search' is never treated as an event id.
  router.get('/search', validate({ query: searchEventsQuerySchema }), eventController.search);
  router.post('/', requireAdmin, validate({ body: createEventSchema }), eventController.create);
  router.post(
    '/:id/book',
    validate({ params: eventIdParamSchema, body: bookTicketsSchema }, 'INVALID_TICKET_COUNT'),
    bookingController.book,
  );
  router.post(
    '/:id/add-seats',
    requireAdmin,
    validate({ params: eventIdParamSchema, body: addSeatsSchema }),
    eventController.addSeats,
  );
  router.put(
    '/:id',
    requireAdmin,
    validate({ params: eventIdParamSchema, body: updateEventSchema }),
    eventController.update,
  );
  router.delete(
    '/:id',
    requireAdmin,
    validate({ params: eventIdParamSchema }),
    eventController.delete,
  );

  return router;
}
