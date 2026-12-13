import { Router } from 'express';
import { EventController } from '../controllers/eventController';
import { authenticate } from '../middleware/authenticate';
import { requireAdmin } from '../middleware/requireAdmin';
import { validate } from '../middleware/validate';
import {
  createEventSchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/eventSchemas';

export function createEventRoutes(eventController: EventController): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/', eventController.listUpcoming);
  // Registered before any /:id routes so 'search' is never treated as an event id.
  router.get('/search', validate({ query: searchEventsQuerySchema }), eventController.search);
  router.post('/', requireAdmin, validate({ body: createEventSchema }), eventController.create);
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
