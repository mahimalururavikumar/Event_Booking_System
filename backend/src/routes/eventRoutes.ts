import { Router } from 'express';
import { EventController } from '../controllers/eventController';
import { authenticate } from '../middleware/authenticate';
import { requireAdmin } from '../middleware/requireAdmin';
import { validate } from '../middleware/validate';
import { createEventSchema } from '../validators/eventSchemas';

export function createEventRoutes(eventController: EventController): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/', eventController.listUpcoming);
  router.post('/', requireAdmin, validate({ body: createEventSchema }), eventController.create);

  return router;
}
