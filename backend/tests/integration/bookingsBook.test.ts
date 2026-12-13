import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createTestPrismaClient, resetDatabase } from '../helpers/db';
import { registerAndLoginUser, seedAndLoginAdmin } from '../helpers/authHelper';
import { FakeClock } from '../helpers/fakeClock';

describe('POST /api/events/:id/book (and delete-with-bookings guard)', () => {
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

  async function createEventAsAdmin(
    app: ReturnType<typeof createApp>,
    adminToken: string,
    overrides: Partial<{
      code: string;
      dateTime: string;
      price: number;
      seatsAvailable: number;
    }> = {},
  ) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: overrides.code ?? 'BOOK-100',
        name: 'Bookable Concert',
        venue: 'Grand Arena',
        category: 'concert',
        dateTime: overrides.dateTime ?? '2026-12-25T19:00:00.000Z',
        price: overrides.price ?? 29.5,
        seatsAvailable: overrides.seatsAvailable ?? 10,
      });
    return res.body.event as { id: string; seatsAvailable: number };
  }

  it('books tickets, returns 201 with snapshot & Clock bookedAt, and decrements seats in DB', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken, userId } = await registerAndLoginUser(app);
    const event = await createEventAsAdmin(app, adminToken, {
      price: 29.5,
      seatsAvailable: 10,
    });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toEqual({
      id: expect.any(String),
      userId,
      eventId: event.id,
      tickets: 3,
      pricePerTicket: 29.5,
      totalPrice: 88.5,
      bookedAt: '2026-12-20T12:00:00.000Z',
      status: 'CONFIRMED',
      cancelledAt: null,
    });

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent!.seatsAvailable).toBe(7);
  });

  it('rejects missing, null, string, 0, negative, and float tickets with 400 INVALID_TICKET_COUNT and leaves seats unchanged', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);
    const event = await createEventAsAdmin(app, adminToken, { seatsAvailable: 5 });

    const invalidBodies = [
      {},
      { tickets: null },
      { tickets: '2' },
      { tickets: 0 },
      { tickets: -1 },
      { tickets: 1.5 },
      { tickets: 1, extra: true },
    ];

    for (const body of invalidBodies) {
      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(body);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_TICKET_COUNT');
    }

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent!.seatsAvailable).toBe(5);
  });

  it('handles seats boundary: tickets == seatsAvailable succeeds (0 left), sold-out and > seatsAvailable fail with 400 NOT_ENOUGH_SEATS', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);
    const event = await createEventAsAdmin(app, adminToken, { seatsAvailable: 2 });

    const overRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(overRes.status).toBe(400);
    expect(overRes.body.error.code).toBe('NOT_ENOUGH_SEATS');
    expect((await prisma.event.findUnique({ where: { id: event.id } }))!.seatsAvailable).toBe(2);

    const exactRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(exactRes.status).toBe(201);
    expect((await prisma.event.findUnique({ where: { id: event.id } }))!.seatsAvailable).toBe(0);

    const soldOutRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(soldOutRes.status).toBe(400);
    expect(soldOutRes.body.error.code).toBe('NOT_ENOUGH_SEATS');
  });

  it('returns 404 for unknown event and 409 EVENT_ALREADY_STARTED when dateTime <= now', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);

    const notFoundRes = await request(app)
      .post('/api/events/00000000-0000-0000-0000-000000000000/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(notFoundRes.status).toBe(404);

    const pastEvent = await createEventAsAdmin(app, adminToken, {
      code: 'PAST-EVT',
      dateTime: '2026-12-20T11:59:59.000Z',
    });
    const exactNowEvent = await createEventAsAdmin(app, adminToken, {
      code: 'NOW-EVT',
      dateTime: '2026-12-20T12:00:00.000Z',
    });

    for (const id of [pastEvent.id, exactNowEvent.id]) {
      const res = await request(app)
        .post(`/api/events/${id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');
      expect((await prisma.event.findUnique({ where: { id } }))!.seatsAvailable).toBe(10);
    }
  });

  it('preserves existing booking totalPrice when event price is updated and blocks deleting event with bookings (409)', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);
    const event = await createEventAsAdmin(app, adminToken, { price: 40, seatsAvailable: 5 });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;

    const updateRes = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ price: 100 });
    expect(updateRes.status).toBe(200);

    const dbBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(dbBooking!.pricePerTicket.toNumber()).toBe(40);
    expect(dbBooking!.totalPrice.toNumber()).toBe(80);

    const delRes = await request(app)
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(409);
    expect(delRes.body.error.code).toBe('EVENT_HAS_BOOKINGS');
  });

  it('rejects unauthenticated booking requests with 401', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });

    const res = await request(app)
      .post('/api/events/00000000-0000-0000-0000-000000000000/book')
      .send({ tickets: 1 });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
