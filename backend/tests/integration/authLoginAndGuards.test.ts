import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { SystemClock } from '../../src/utils/clock';
import { createTestPrismaClient, resetDatabase } from '../helpers/db';
import { authenticate } from '../../src/middleware/authenticate';
import { requireAdmin } from '../../src/middleware/requireAdmin';
import { errorHandler } from '../../src/middleware/errorHandler';
import { seedAdmin } from '../../prisma/seed';
import { env } from '../../src/config/env';

describe('POST /api/auth/login, route guards, and admin seed', () => {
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

  function createGuardedTestApp() {
    const testApp = express();
    testApp.get('/test/protected', authenticate, (req, res) => {
      res.json({ user: req.user });
    });
    testApp.get('/test/admin', authenticate, requireAdmin, (req, res) => {
      res.json({ ok: true, user: req.user });
    });
    testApp.use(errorHandler);
    return testApp;
  }

  it('logs in a registered user with 200 { token, user } and valid JWT claims', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });

    await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'StrongPassword1',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'ALICE@example.com',
      password: 'StrongPassword1',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body).toEqual({
      token: expect.any(String),
      user: {
        id: expect.any(String),
        name: 'Alice',
        email: 'alice@example.com',
        role: 'USER',
      },
    });
    expect(loginRes.body.user).not.toHaveProperty('passwordHash');

    const decoded = jwt.verify(loginRes.body.token, env.JWT_SECRET) as jwt.JwtPayload;
    expect(decoded.sub).toBe(loginRes.body.user.id);
    expect(decoded.role).toBe('USER');
    expect(typeof decoded.exp).toBe('number');
  });

  it('returns the exact same 401 error message for unknown email and wrong password', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });

    await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'StrongPassword1',
    });

    const unknownRes = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'StrongPassword1',
    });

    const wrongPwRes = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword1',
    });

    expect(unknownRes.status).toBe(401);
    expect(wrongPwRes.status).toBe(401);
    expect(unknownRes.body.error.message).toBe(wrongPwRes.body.error.message);
  });

  it('guards test-only routes with authenticate (401) and requireAdmin (403 for USER, 200 for ADMIN)', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });
    const guardedApp = createGuardedTestApp();

    // Missing token -> 401
    const noTokenRes = await request(guardedApp).get('/test/protected');
    expect(noTokenRes.status).toBe(401);

    // Register & login as USER
    await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'StrongPassword1',
    });
    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'StrongPassword1',
    });

    const protectedOk = await request(guardedApp)
      .get('/test/protected')
      .set('Authorization', `Bearer ${userLogin.body.token}`);
    expect(protectedOk.status).toBe(200);

    const adminForbidden = await request(guardedApp)
      .get('/test/admin')
      .set('Authorization', `Bearer ${userLogin.body.token}`);
    expect(adminForbidden.status).toBe(403);
    expect(adminForbidden.body.error.code).toBe('FORBIDDEN');

    // Seed ADMIN and login
    await seedAdmin(prisma, 'admin@example.com', 'AdminSecret123');
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminSecret123',
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('ADMIN');

    const adminAllowed = await request(guardedApp)
      .get('/test/admin')
      .set('Authorization', `Bearer ${adminLogin.body.token}`);
    expect(adminAllowed.status).toBe(200);
    expect(adminAllowed.body.ok).toBe(true);
  });

  it('seedAdmin is idempotent and running it twice creates only one admin', async () => {
    await seedAdmin(prisma, 'admin@example.com', 'AdminSecret123');
    await seedAdmin(prisma, 'admin@example.com', 'AdminSecret123');

    const admins = await prisma.user.findMany({
      where: { email: 'admin@example.com' },
    });

    expect(admins).toHaveLength(1);
    expect(admins[0].role).toBe('ADMIN');
  });
});
