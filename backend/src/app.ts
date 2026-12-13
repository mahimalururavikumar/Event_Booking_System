import express, { Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { PrismaClient } from '@prisma/client';
import { Clock } from './utils/clock';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { PrismaUserRepository } from './repositories/userRepository';
import { AuthService } from './services/authService';
import { AuthController } from './controllers/authController';
import { createAuthRoutes } from './routes/authRoutes';
import { PrismaEventRepository } from './repositories/eventRepository';
import { EventService } from './services/eventService';
import { EventController } from './controllers/eventController';
import { createEventRoutes } from './routes/eventRoutes';
import { PrismaBookingRepository } from './repositories/bookingRepository';
import { BookingService } from './services/bookingService';
import { BookingController } from './controllers/bookingController';
import { createBookingRoutes } from './routes/bookingRoutes';

export interface AppDeps {
  prisma: PrismaClient;
  clock: Clock;
  corsOrigin?: string;
}

/**
 * Builds the configured Express application without binding a network port,
 * enabling isolated integration testing with Supertest.
 */
export function createApp(deps: AppDeps): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: deps.corsOrigin ?? env.CORS_ORIGIN }));
  app.use(express.json());

  app.get('/api/health', async (_req, res, next) => {
    try {
      await deps.prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ status: 'ok' });
    } catch (err) {
      next(err);
    }
  });

  const userRepo = new PrismaUserRepository(deps.prisma);
  const authService = new AuthService(userRepo);
  const authController = new AuthController(authService);
  app.use('/api/auth', createAuthRoutes(authController));

  const eventRepo = new PrismaEventRepository(deps.prisma);
  const eventService = new EventService(eventRepo, deps.clock);
  const eventController = new EventController(eventService);

  const bookingRepo = new PrismaBookingRepository(deps.prisma);
  const bookingService = new BookingService(eventRepo, bookingRepo, deps.clock);
  const bookingController = new BookingController(bookingService);

  app.use('/api/events', createEventRoutes(eventController, bookingController));
  app.use('/api/bookings', createBookingRoutes(bookingController));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
