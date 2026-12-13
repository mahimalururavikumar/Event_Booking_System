import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { createTestPrismaClient, resetDatabase } from '../helpers/db';
import { registerAndLoginUser, seedAndLoginAdmin } from '../helpers/authHelper';
import { FakeClock } from '../helpers/fakeClock';

describe('GET /api/events/search', () => {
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

  async function seedEvents(app: ReturnType<typeof createApp>, adminToken: string) {
    const events = [
      {
        code: 'PAST-1',
        name: 'Past Rock Concert',
        venue: 'City Arena',
        category: 'concert',
        dateTime: '2026-12-20T10:00:00.000Z',
        price: 40,
        seatsAvailable: 20,
      },
      {
        code: 'ROCK-1',
        name: 'Rock Symphony',
        venue: 'Grand Arena',
        category: 'concert',
        dateTime: '2026-12-22T18:00:00.000Z',
        price: 50,
        seatsAvailable: 100,
      },
      {
        code: 'CONF-1',
        name: 'TypeScript Summit',
        venue: 'Grand Convention Center',
        category: 'conference',
        dateTime: '2026-12-25T09:00:00.000Z',
        price: 150,
        seatsAvailable: 200,
      },
      {
        code: 'GAME-1',
        name: 'Championship Finals',
        venue: 'National Stadium',
        category: 'sports',
        dateTime: '2026-12-28T19:00:00.000Z',
        price: 80,
        seatsAvailable: 500,
      },
    ];

    for (const ev of events) {
      await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send(ev);
    }
  }

  it('filters individually by name, venue, category, date range, and price range (upcoming only)', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);
    await seedEvents(app, adminToken);

    const authGet = (url: string) =>
      request(app).get(url).set('Authorization', `Bearer ${userToken}`);

    // name partial, case-insensitive (excludes PAST-1)
    const nameRes = await authGet('/api/events/search?name=rock');
    expect(nameRes.status).toBe(200);
    expect(nameRes.body.events.map((e: { code: string }) => e.code)).toEqual(['ROCK-1']);

    // venue partial, case-insensitive
    const venueRes = await authGet('/api/events/search?venue=grand');
    expect(venueRes.status).toBe(200);
    expect(venueRes.body.events.map((e: { code: string }) => e.code)).toEqual(['ROCK-1', 'CONF-1']);

    // category exact, case-insensitive (must not match partial like 'conc')
    const catRes = await authGet('/api/events/search?category=SPORTS');
    expect(catRes.status).toBe(200);
    expect(catRes.body.events.map((e: { code: string }) => e.code)).toEqual(['GAME-1']);
    const catPartialRes = await authGet('/api/events/search?category=conc');
    expect(catPartialRes.status).toBe(200);
    expect(catPartialRes.body.events).toEqual([]);

    // inclusive date range
    const dateRes = await authGet(
      '/api/events/search?from=2026-12-22T18:00:00.000Z&to=2026-12-25T09:00:00.000Z',
    );
    expect(dateRes.status).toBe(200);
    expect(dateRes.body.events.map((e: { code: string }) => e.code)).toEqual(['ROCK-1', 'CONF-1']);

    // inclusive price range
    const priceRes = await authGet('/api/events/search?minPrice=50&maxPrice=80');
    expect(priceRes.status).toBe(200);
    expect(priceRes.body.events.map((e: { code: string }) => e.code)).toEqual(['ROCK-1', 'GAME-1']);
  });

  it('combines multiple filters with AND and returns [] on no match', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);
    await seedEvents(app, adminToken);

    const combinedRes = await request(app)
      .get('/api/events/search?venue=grand&category=conference&minPrice=100')
      .set('Authorization', `Bearer ${userToken}`);
    expect(combinedRes.status).toBe(200);
    expect(combinedRes.body.events.map((e: { code: string }) => e.code)).toEqual(['CONF-1']);

    const noMatchRes = await request(app)
      .get('/api/events/search?name=nonexistent')
      .set('Authorization', `Bearer ${userToken}`);
    expect(noMatchRes.status).toBe(200);
    expect(noMatchRes.body).toEqual({ events: [] });
  });

  it('rejects invalid search query parameters with 400', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });
    const { token: userToken } = await registerAndLoginUser(app);

    const invalidQueries = [
      '/api/events/search?minPrice=abc',
      '/api/events/search?maxPrice=-5',
      '/api/events/search?from=not-a-date',
      '/api/events/search?to=2026-99-99',
      '/api/events/search?from=2026-12-28T00:00:00.000Z&to=2026-12-20T00:00:00.000Z',
      '/api/events/search?minPrice=100&maxPrice=50',
      '/api/events/search?unknownParam=foo',
    ];

    for (const url of invalidQueries) {
      const res = await request(app).get(url).set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rejects unauthenticated search requests with 401', async () => {
    const clock = new FakeClock('2026-12-20T12:00:00.000Z');
    const app = createApp({ prisma, clock });

    const res = await request(app).get('/api/events/search?name=rock');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
