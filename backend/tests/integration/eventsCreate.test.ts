import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { SystemClock } from '../../src/utils/clock';
import { createTestPrismaClient, resetDatabase } from '../helpers/db';
import { registerAndLoginUser, seedAndLoginAdmin } from '../helpers/authHelper';

describe('POST /api/events', () => {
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

  const validPayload = {
    code: ' rock-101 ',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'Concert',
    dateTime: '2026-12-25T19:30:00.000Z',
    price: 49.99,
    seatsAvailable: 250,
  };

  it('allows ADMIN to create an event and returns 201 with all R16 fields', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token } = await seedAndLoginAdmin(app, prisma);

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(validPayload);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      event: {
        id: expect.any(String),
        code: 'ROCK-101',
        name: 'Rock Night',
        venue: 'City Arena',
        category: 'concert',
        dateTime: '2026-12-25T19:30:00.000Z',
        price: 49.99,
        seatsAvailable: 250,
      },
    });

    const saved = await prisma.event.findUnique({ where: { id: res.body.event.id } });
    expect(saved).not.toBeNull();
    expect(saved!.code).toBe('ROCK-101');
  });

  it('rejects USER role with 403 FORBIDDEN', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token } = await registerAndLoginUser(app);

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(validPayload);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects unauthenticated requests with 401 UNAUTHORIZED', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });

    const res = await request(app).post('/api/events').send(validPayload);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects missing, empty, or invalid fields and unknown keys with 400', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token } = await seedAndLoginAdmin(app, prisma);

    const invalidCases = [
      { ...validPayload, code: '   ' },
      { ...validPayload, name: '' },
      { ...validPayload, venue: '' },
      { ...validPayload, category: '  ' },
      { ...validPayload, dateTime: 'not-a-date' },
      { ...validPayload, price: -0.01 },
      { ...validPayload, price: '49.99' },
      { ...validPayload, seatsAvailable: -1 },
      { ...validPayload, seatsAvailable: 1.5 },
      { ...validPayload, seatsAvailable: '10' },
      { ...validPayload, extraField: 'unexpected' },
    ];

    for (const payload of invalidCases) {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const missingCode = { ...validPayload } as Record<string, unknown>;
    delete missingCode.code;
    const missingRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(missingCode);
    expect(missingRes.status).toBe(400);
    expect(missingRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects duplicate event code (exact, case, and whitespace variants) with 409 EVENT_CODE_EXISTS', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token } = await seedAndLoginAdmin(app, prisma);

    const first = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validPayload, code: 'ROCK-101' });
    expect(first.status).toBe(201);

    for (const dupCode of ['ROCK-101', 'rock-101', '  rOcK-101  ']) {
      const dupRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({ ...validPayload, code: dupCode });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.code).toBe('EVENT_CODE_EXISTS');
    }

    const prefixRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validPayload, code: 'ROCK-101-VIP' });
    expect(prefixRes.status).toBe(201);
  });

  it('maps database unique-constraint violation on concurrent duplicate code to 409 EVENT_CODE_EXISTS', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token } = await seedAndLoginAdmin(app, prisma);

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({ ...validPayload, code: 'RACE-1' }),
      request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({ ...validPayload, code: 'race-1' }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const conflictRes = r1.status === 409 ? r1 : r2;
    expect(conflictRes.body.error.code).toBe('EVENT_CODE_EXISTS');
  });
});
