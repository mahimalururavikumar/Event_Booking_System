import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createTestPrismaClient, resetDatabase } from '../helpers/db';
import { registerAndLoginUser, seedAndLoginAdmin } from '../helpers/authHelper';
import { FakeClock } from '../helpers/fakeClock';

describe('GET /api/bookings/me', () => {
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

  it('returns only the caller bookings ordered newest-first with event summary and canCancel', async () => {
    const clock = new FakeClock('2026-12-20T10:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: aliceToken, userId: aliceId } = await registerAndLoginUser(app, {
      name: 'Alice',
      email: 'alice@example.com',
    });
    const { token: bobToken } = await registerAndLoginUser(app, {
      name: 'Bob',
      email: 'bob@example.com',
    });

    const e1Res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'EARLY-1',
        name: 'Early Concert',
        venue: 'Small Hall',
        category: 'concert',
        dateTime: '2026-12-20T11:00:00.000Z',
        price: 25,
        seatsAvailable: 20,
      });
    const e2Res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'FUTURE-1',
        name: 'Future Summit',
        venue: 'Big Arena',
        category: 'conference',
        dateTime: '2026-12-28T18:00:00.000Z',
        price: 75,
        seatsAvailable: 20,
      });

    const earlyEvent = e1Res.body.event;
    const futureEvent = e2Res.body.event;

    const b1 = await request(app)
      .post(`/api/events/${earlyEvent.id}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 1 });
    clock.advanceMs(60_000);

    await request(app)
      .post(`/api/events/${futureEvent.id}/book`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ tickets: 3 });
    clock.advanceMs(60_000);

    const b2 = await request(app)
      .post(`/api/events/${futureEvent.id}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 2 });

    // Move clock past earlyEvent start time
    clock.set('2026-12-20T11:05:00.000Z');

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(2);
    expect(res.body.bookings[0]).toEqual({
      id: b2.body.booking.id,
      userId: aliceId,
      eventId: futureEvent.id,
      tickets: 2,
      pricePerTicket: 75,
      totalPrice: 150,
      bookedAt: b2.body.booking.bookedAt,
      status: 'CONFIRMED',
      cancelledAt: null,
      canCancel: true,
      event: {
        id: futureEvent.id,
        code: 'FUTURE-1',
        name: 'Future Summit',
        venue: 'Big Arena',
        dateTime: '2026-12-28T18:00:00.000Z',
      },
    });
    expect(res.body.bookings[1].id).toBe(b1.body.booking.id);
    expect(res.body.bookings[1].canCancel).toBe(false);
  });

  it('returns an empty array when the user has no bookings', async () => {
    const clock = new FakeClock('2026-12-20T10:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token } = await registerAndLoginUser(app);

    const res = await request(app).get('/api/bookings/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ bookings: [] });
  });

  it('rejects unauthenticated requests with 401', async () => {
    const clock = new FakeClock('2026-12-20T10:00:00.000Z');
    const app = createApp({ prisma, clock });

    const res = await request(app).get('/api/bookings/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
