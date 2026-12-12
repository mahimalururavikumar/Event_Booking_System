import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { validate } from '../middleware/validate';
import { registerSchema } from '../validators/authSchemas';

export function createAuthRoutes(authController: AuthController): Router {
  const router = Router();

  router.post('/register', validate({ body: registerSchema }), authController.register);

  return router;
}
