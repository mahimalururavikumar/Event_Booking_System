import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { SystemClock } from '../../src/utils/clock';
import { createTestPrismaClient } from '../helpers/db';
import { AppError } from '../../src/utils/errors';

describe('App skeleton and health endpoint', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = createTestPrismaClient();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('GET /api/health returns 200 { status: "ok" } when database is reachable', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('returns 404 in standard error format for unknown routes', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });

    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  it('maps thrown AppError from a failing dependency using the standard error format', async () => {
    const failingPrisma = {
      $queryRaw: jest.fn().mockRejectedValue(new AppError(503, 'DB_UNAVAILABLE', 'Database down')),
    } as unknown as PrismaClient;
    const app = createApp({ prisma: failingPrisma, clock: new SystemClock() });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      error: {
        code: 'DB_UNAVAILABLE',
        message: 'Database down',
      },
    });
  });
});
