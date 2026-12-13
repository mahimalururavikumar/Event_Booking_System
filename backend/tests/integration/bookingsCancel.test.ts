import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createTestPrismaClient, resetDatabase } from '../helpers/db';
import { registerAndLoginUser, seedAndLoginAdmin } from '../helpers/authHelper';
import { FakeClock } from '../helpers/fakeClock';

describe('POST /api/bookings/:id/cancel', () => {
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

  it('allows booking owner to cancel before start, returns seats, and allows re-booking', async () => {
    const clock = new FakeClock('2026-12-20T10:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'CANCEL-1',
        name: 'Concert',
        venue: 'Arena',
        category: 'concert',
        dateTime: '2026-12-20T12:00:00.000Z',
        price: 50,
        seatsAvailable: 5,
      });
    const eventId = eventRes.body.event.id as string;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 5 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;
    expect((await prisma.event.findUnique({ where: { id: eventId } }))!.seatsAvailable).toBe(0);

    clock.set('2026-12-20T11:59:59.000Z');
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking).toMatchObject({
      id: bookingId,
      status: 'CANCELLED',
      cancelledAt: '2026-12-20T11:59:59.000Z',
    });
    expect((await prisma.event.findUnique({ where: { id: eventId } }))!.seatsAvailable).toBe(5);

    // Re-booking returned seats succeeds
    const rebookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(rebookRes.status).toBe(201);
    expect((await prisma.event.findUnique({ where: { id: eventId } }))!.seatsAvailable).toBe(3);
  });

  it('rejects another USER and a non-owner ADMIN with 403 and leaves booking and seats unchanged', async () => {
    const clock = new FakeClock('2026-12-20T10:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: aliceToken } = await registerAndLoginUser(app, {
      name: 'Alice',
      email: 'alice@example.com',
    });
    const { token: bobToken } = await registerAndLoginUser(app, {
      name: 'Bob',
      email: 'bob@example.com',
    });

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'OWNER-1',
        name: 'Show',
        venue: 'Arena',
        category: 'concert',
        dateTime: '2026-12-25T12:00:00.000Z',
        price: 50,
        seatsAvailable: 10,
      });
    const eventId = eventRes.body.event.id as string;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 3 });
    const bookingId = bookRes.body.booking.id as string;

    const bobRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobRes.status).toBe(403);
    expect(bobRes.body.error.code).toBe('FORBIDDEN');

    const adminRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(403);
    expect(adminRes.body.error.code).toBe('FORBIDDEN');

    const dbBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(dbBooking!.status).toBe('CONFIRMED');
    expect((await prisma.event.findUnique({ where: { id: eventId } }))!.seatsAvailable).toBe(7);
  });

  it('rejects unknown booking (404), double cancel (409 ALREADY_CANCELLED), started event (409 EVENT_ALREADY_STARTED), and no token (401)', async () => {
    const clock = new FakeClock('2026-12-20T10:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);

    const noTokenRes = await request(app).post(
      '/api/bookings/00000000-0000-0000-0000-000000000000/cancel',
    );
    expect(noTokenRes.status).toBe(401);

    const notFoundRes = await request(app)
      .post('/api/bookings/00000000-0000-0000-0000-000000000000/cancel')
      .set('Authorization', `Bearer ${userToken}`);
    expect(notFoundRes.status).toBe(404);

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'BOUNDARY-1',
        name: 'Show',
        venue: 'Arena',
        category: 'concert',
        dateTime: '2026-12-20T12:00:00.000Z',
        price: 50,
        seatsAvailable: 10,
      });
    const eventId = eventRes.body.event.id as string;

    const b1 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    const b2 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    // Cancel b1 once -> 200 (seats: 10 - 2 - 3 + 2 = 7)
    const firstCancel = await request(app)
      .post(`/api/bookings/${b1.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(firstCancel.status).toBe(200);
    expect((await prisma.event.findUnique({ where: { id: eventId } }))!.seatsAvailable).toBe(7);

    // Cancel b1 twice -> 409 ALREADY_CANCELLED, seats stay 7
    const secondCancel = await request(app)
      .post(`/api/bookings/${b1.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(secondCancel.status).toBe(409);
    expect(secondCancel.body.error.code).toBe('ALREADY_CANCELLED');
    expect((await prisma.event.findUnique({ where: { id: eventId } }))!.seatsAvailable).toBe(7);

    // Advance clock to exact start time -> b2 cancel fails with 409 EVENT_ALREADY_STARTED
    clock.set('2026-12-20T12:00:00.000Z');
    const startedCancel = await request(app)
      .post(`/api/bookings/${b2.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(startedCancel.status).toBe(409);
    expect(startedCancel.body.error.code).toBe('EVENT_ALREADY_STARTED');
    expect((await prisma.event.findUnique({ where: { id: eventId } }))!.seatsAvailable).toBe(7);
  });
});
