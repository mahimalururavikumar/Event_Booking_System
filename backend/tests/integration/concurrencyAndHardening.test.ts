import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createTestPrismaClient, resetDatabase } from '../helpers/db';
import { registerAndLoginUser, seedAndLoginAdmin } from '../helpers/authHelper';
import { FakeClock } from '../helpers/fakeClock';

describe('Concurrency and security hardening', () => {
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

  it('never oversells when N parallel booking requests compete for the last seats', async () => {
    const clock = new FakeClock('2026-12-20T10:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);

    const userTokens: string[] = [];
    for (let i = 0; i < 8; i++) {
      const { token } = await registerAndLoginUser(app, {
        name: `User ${i}`,
        email: `user${i}@example.com`,
      });
      userTokens.push(token);
    }

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'RACE-SEATS',
        name: 'Limited Show',
        venue: 'Small Room',
        category: 'concert',
        dateTime: '2026-12-25T19:00:00.000Z',
        price: 50,
        seatsAvailable: 5,
      });
    const eventId = eventRes.body.event.id as string;

    // 8 parallel users each try to book 2 tickets for 5 available seats -> max 2 succeed (4 tickets, 1 left)
    const responses = await Promise.all(
      userTokens.map((token) =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 2 }),
      ),
    );

    const successes = responses.filter((r) => r.status === 201);
    const failures = responses.filter((r) => r.status === 400);

    expect(successes).toHaveLength(2);
    expect(failures).toHaveLength(6);
    for (const fail of failures) {
      expect(fail.body.error.code).toBe('NOT_ENOUGH_SEATS');
    }

    const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(dbEvent!.seatsAvailable).toBe(1);
    expect(dbEvent!.seatsAvailable).toBeGreaterThanOrEqual(0);

    const confirmedBookings = await prisma.booking.findMany({
      where: { eventId, status: 'CONFIRMED' },
    });
    const totalTicketsBooked = confirmedBookings.reduce((sum, b) => sum + b.tickets, 0);
    expect(totalTicketsBooked).toBe(4);
    expect(totalTicketsBooked).toBeLessThanOrEqual(5);
  });

  it('returns seats only once when two parallel cancel requests target the same booking', async () => {
    const clock = new FakeClock('2026-12-20T10:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'RACE-CANCEL',
        name: 'Cancel Race',
        venue: 'Arena',
        category: 'concert',
        dateTime: '2026-12-25T19:00:00.000Z',
        price: 50,
        seatsAvailable: 10,
      });
    const eventId = eventRes.body.event.id as string;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    const bookingId = bookRes.body.booking.id as string;

    const [c1, c2] = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`),
    ]);

    const statuses = [c1.status, c2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);
    const conflict = c1.status === 409 ? c1 : c2;
    expect(conflict.body.error.code).toBe('ALREADY_CANCELLED');

    const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(dbEvent!.seatsAvailable).toBe(10);
  });

  it('blocks negative seatsAvailable at the PostgreSQL CHECK constraint level', async () => {
    const clock = new FakeClock('2026-12-20T10:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'CHK-1',
        name: 'Constraint Check',
        venue: 'Arena',
        category: 'concert',
        dateTime: '2026-12-25T19:00:00.000Z',
        price: 50,
        seatsAvailable: 1,
      });
    const eventId = eventRes.body.event.id as string;

    await expect(
      prisma.$executeRaw`UPDATE "Event" SET "seatsAvailable" = -1 WHERE id = ${eventId}`,
    ).rejects.toThrow();

    const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(dbEvent!.seatsAvailable).toBe(1);
  });

  it('applies helmet and cors headers, rejects malformed JSON with 400, and never leaks passwordHash', async () => {
    const clock = new FakeClock('2026-12-20T10:00:00.000Z');
    const app = createApp({ prisma, clock, corsOrigin: 'http://localhost:5173' });

    const regRes = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'http://localhost:5173')
      .send({
        name: 'Sec User',
        email: 'sec@example.com',
        password: 'StrongPassword1',
      });

    expect(regRes.status).toBe(201);
    expect(regRes.headers['x-content-type-options']).toBe('nosniff');
    expect(regRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(JSON.stringify(regRes.body)).not.toContain('passwordHash');

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'sec@example.com',
      password: 'StrongPassword1',
    });
    expect(loginRes.status).toBe(200);
    expect(JSON.stringify(loginRes.body)).not.toContain('passwordHash');

    const meRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    expect(meRes.status).toBe(200);
    expect(JSON.stringify(meRes.body)).not.toContain('passwordHash');

    // Malformed JSON payload -> 400 instead of 500
    const badJsonRes = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.body.error.code).toBe('INVALID_JSON');
  });
});
