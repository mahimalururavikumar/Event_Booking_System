import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { SystemClock } from '../../src/utils/clock';
import { createTestPrismaClient, resetDatabase } from '../helpers/db';
import { registerAndLoginUser, seedAndLoginAdmin } from '../helpers/authHelper';

describe('DELETE /api/events/:id', () => {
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
    code: 'DEL-100',
    name: 'Delete Me',
    venue: 'Hall A',
    category: 'concert',
    dateTime: '2026-12-25T19:00:00.000Z',
    price: 30,
    seatsAvailable: 50,
  };

  it('allows ADMIN to delete an event and returns 204', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token } = await seedAndLoginAdmin(app, prisma);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(basePayload);
    const id = created.body.event.id as string;

    const delRes = await request(app)
      .delete(`/api/events/${id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(delRes.status).toBe(204);
    expect(delRes.text).toBe('');

    const found = await prisma.event.findUnique({ where: { id } });
    expect(found).toBeNull();
  });

  it('rejects USER with 403 FORBIDDEN and leaves event intact', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token: adminToken } = await seedAndLoginAdmin(app, prisma);
    const { token: userToken } = await registerAndLoginUser(app);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(basePayload);
    const id = created.body.event.id as string;

    const res = await request(app)
      .delete(`/api/events/${id}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(await prisma.event.findUnique({ where: { id } })).not.toBeNull();
  });

  it('returns 404 for an unknown event id', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const { token } = await seedAndLoginAdmin(app, prisma);

    const res = await request(app)
      .delete('/api/events/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });

  it('rejects unauthenticated requests with 401 UNAUTHORIZED', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });

    const res = await request(app).delete('/api/events/00000000-0000-0000-0000-000000000000');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
