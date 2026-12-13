import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { SystemClock } from '../../src/utils/clock';
import { createTestPrismaClient, resetDatabase } from '../helpers/db';
import { registerAndLoginUser, seedAndLoginAdmin } from '../helpers/authHelper';

describe('PUT /api/events/:id', () => {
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

  const basePayload = {
    code: 'EVT-100',
    name: 'Original Event',
    venue: 'Hall A',
    category: 'concert',
    dateTime: '2026-12-25T19:00:00.000Z',
    price: 50,
    seatsAvailable: 100,
  };

  it('allows ADMIN to perform partial and full updates and keeps seatsAvailable unchanged', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token } = await seedAndLoginAdmin(app, prisma);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(basePayload);
    const id = created.body.event.id as string;

    const partialRes = await request(app)
      .put(`/api/events/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '  Updated Event Name  ', price: 75.25 });

    expect(partialRes.status).toBe(200);
    expect(partialRes.body.event).toEqual({
      id,
      code: 'EVT-100',
      name: 'Updated Event Name',
      venue: 'Hall A',
      category: 'concert',
      dateTime: '2026-12-25T19:00:00.000Z',
      price: 75.25,
      seatsAvailable: 100,
    });

    // Re-sending the event's own code (even differing by case/whitespace) succeeds
    const sameCodeRes = await request(app)
      .put(`/api/events/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: ' evt-100 ',
        venue: 'Hall B',
        category: 'THEATRE',
        dateTime: '2026-12-26T20:00:00.000Z',
      });

    expect(sameCodeRes.status).toBe(200);
    expect(sameCodeRes.body.event.code).toBe('EVT-100');
    expect(sameCodeRes.body.event.venue).toBe('Hall B');
    expect(sameCodeRes.body.event.category).toBe('theatre');
  });

  it('rejects changing code to one already used by another event with 409 EVENT_CODE_EXISTS', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token } = await seedAndLoginAdmin(app, prisma);

    const e1 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(basePayload);
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...basePayload, code: 'EVT-200' });

    const conflictRes = await request(app)
      .put(`/api/events/${e1.body.event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ code: ' evt-200 ' });

    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe('EVENT_CODE_EXISTS');
  });

  it('rejects seatsAvailable in body, empty body, and invalid field values with 400', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token } = await seedAndLoginAdmin(app, prisma);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(basePayload);
    const id = created.body.event.id as string;

    const invalidPayloads = [
      {},
      { seatsAvailable: 200 },
      { name: '   ' },
      { price: -10 },
      { dateTime: 'bad-date' },
      { unknownField: 'nope' },
    ];

    for (const payload of invalidPayloads) {
      const res = await request(app)
        .put(`/api/events/${id}`)
        .set('Authorization', `Bearer ${token}`)
        .send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('returns 404 for unknown event id', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token } = await seedAndLoginAdmin(app, prisma);

    const res = await request(app)
      .put('/api/events/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated' });

    expect(res.status).toBe(404);
  });

  it('rejects USER with 403 and unauthenticated requests with 401', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(basePayload);
    const id = created.body.event.id as string;

    const userRes = await request(app)
      .put(`/api/events/${id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Hacked' });
    expect(userRes.status).toBe(403);

    const noTokenRes = await request(app).put(`/api/events/${id}`).send({ name: 'Hacked' });
    expect(noTokenRes.status).toBe(401);
  });
});
