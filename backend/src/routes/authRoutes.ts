import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { validate } from '../middleware/validate';
import { loginSchema, registerSchema } from '../validators/authSchemas';

export function createAuthRoutes(authController: AuthController): Router {
  const router = Router();

  router.post('/register', validate({ body: registerSchema }), authController.register);
  router.post('/login', validate({ body: loginSchema }), authController.login);

  return router;
}
