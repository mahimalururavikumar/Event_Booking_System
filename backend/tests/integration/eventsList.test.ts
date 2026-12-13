import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createTestPrismaClient, resetDatabase } from '../helpers/db';
import { registerAndLoginUser, seedAndLoginAdmin } from '../helpers/authHelper';
import { FakeClock } from '../helpers/fakeClock';

describe('GET /api/events', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = createTestPrismaClient();
    await prisma.$connect();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns only upcoming events sorted ascending by dateTime, including sold-out events', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);

    const create = (code: string, dateTime: string, seatsAvailable = 50) =>
      request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code,
          name: `Event ${code}`,
          venue: 'Main Arena',
          category: 'concert',
          dateTime,
          price: 25,
          seatsAvailable,
        });

    await create('PAST-1', '2026-12-20T11:59:59.000Z');
    await create('AT-NOW', '2026-12-20T12:00:00.000Z');
    await create('UPCOMING-2', '2026-12-25T18:00:00.000Z');
    await create('UPCOMING-1-SOLDOUT', '2026-12-20T12:00:01.000Z', 0);

    const res = await request(app).get('/api/events').set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(2);
    expect(res.body.events.map((e: { code: string }) => e.code)).toEqual([
      'UPCOMING-1-SOLDOUT',
      'UPCOMING-2',
    ]);
    expect(res.body.events[0].seatsAvailable).toBe(0);
  });

  it('returns an empty array when there are no upcoming events', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token } = await registerAndLoginUser(app);

    const res = await request(app).get('/api/events').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ events: [] });
  });

  it('rejects unauthenticated requests with 401', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });

    const res = await request(app).get('/api/events');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
