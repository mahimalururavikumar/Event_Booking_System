import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createTestPrismaClient, resetDatabase } from '../helpers/db';
import { registerAndLoginUser, seedAndLoginAdmin } from '../helpers/authHelper';
import { FakeClock } from '../helpers/fakeClock';

describe('POST /api/events/:id/add-seats', () => {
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

  it('allows ADMIN to add seats and makes a sold-out event bookable again', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'SOLDOUT-1',
        name: 'Hot Show',
        venue: 'Arena',
        category: 'concert',
        dateTime: '2026-12-25T19:00:00.000Z',
        price: 50,
        seatsAvailable: 0,
      });
    const eventId = created.body.event.id as string;

    // Booking while sold out fails
    const failedBook = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(failedBook.status).toBe(400);

    // ADMIN adds 50 seats
    const addRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expect(addRes.status).toBe(200);
    expect(addRes.body.event.seatsAvailable).toBe(50);

    // Now booking succeeds
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    expect((await prisma.event.findUnique({ where: { id: eventId } }))!.seatsAvailable).toBe(48);
  });

  it('rejects invalid seat counts with 400 and unknown event with 404', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'ADD-1',
        name: 'Show',
        venue: 'Arena',
        category: 'concert',
        dateTime: '2026-12-25T19:00:00.000Z',
        price: 50,
        seatsAvailable: 10,
      });
    const eventId = created.body.event.id as string;

    for (const body of [
      {},
      { seats: 0 },
      { seats: -5 },
      { seats: 1.5 },
      { seats: '10' },
      { seats: 5, extra: true },
    ]) {
      const res = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const notFoundRes = await request(app)
      .post('/api/events/00000000-0000-0000-0000-000000000000/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(notFoundRes.status).toBe(404);
  });

  it('rejects USER with 403 and unauthenticated requests with 401', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'GUARD-1',
        name: 'Show',
        venue: 'Arena',
        category: 'concert',
        dateTime: '2026-12-25T19:00:00.000Z',
        price: 50,
        seatsAvailable: 10,
      });
    const eventId = created.body.event.id as string;

    const userRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 10 });
    expect(userRes.status).toBe(403);

    const noTokenRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .send({ seats: 10 });
    expect(noTokenRes.status).toBe(401);
  });
});
