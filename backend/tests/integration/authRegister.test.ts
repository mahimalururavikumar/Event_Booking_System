import request from 'supertest';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../../src/app';
import { SystemClock } from '../../src/utils/clock';
import { createTestPrismaClient, resetDatabase } from '../helpers/db';

describe('POST /api/auth/register', () => {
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

  it('registers a new user, hashes the password, and returns 201 without passwordHash', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Bob Builder',
      email: 'Bob@Example.COM',
      password: 'StrongPassword1',
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      user: {
        id: expect.any(String),
        name: 'Bob Builder',
        email: 'bob@example.com',
        role: 'USER',
      },
    });
    expect(res.body.user).not.toHaveProperty('password');
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const dbUser = await prisma.user.findUnique({ where: { email: 'bob@example.com' } });
    expect(dbUser).not.toBeNull();
    expect(dbUser!.role).toBe('USER');
    expect(dbUser!.passwordHash).not.toBe('StrongPassword1');
    expect(await bcrypt.compare('StrongPassword1', dbUser!.passwordHash)).toBe(true);
  });

  it('rejects duplicate email case-insensitively with 409', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });

    await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'StrongPassword1',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Bob Two',
      email: 'BOB@example.com',
      password: 'StrongPassword2',
    });

    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'EMAIL_EXISTS',
      message: expect.any(String),
    });
  });

  it('rejects invalid name, invalid email, and password shorter than 8 characters with 400', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });

    const invalidNameRes = await request(app).post('/api/auth/register').send({
      name: '   ',
      email: 'valid@example.com',
      password: 'StrongPassword1',
    });
    expect(invalidNameRes.status).toBe(400);
    expect(invalidNameRes.body.error.code).toBe('VALIDATION_ERROR');

    const invalidEmailRes = await request(app).post('/api/auth/register').send({
      name: 'Valid Name',
      email: 'not-an-email',
      password: 'StrongPassword1',
    });
    expect(invalidEmailRes.status).toBe(400);
    expect(invalidEmailRes.body.error.code).toBe('VALIDATION_ERROR');

    const shortPasswordRes = await request(app).post('/api/auth/register').send({
      name: 'Valid Name',
      email: 'valid2@example.com',
      password: '1234567',
    });
    expect(shortPasswordRes.status).toBe(400);
    expect(shortPasswordRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a role sent in the request body and never creates an ADMIN', async () => {
    const app = createApp({ prisma, clock: new SystemClock() });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Hacker',
      email: 'hacker@example.com',
      password: 'StrongPassword1',
      role: 'ADMIN',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');

    const dbUser = await prisma.user.findUnique({ where: { email: 'hacker@example.com' } });
    expect(dbUser).toBeNull();
  });
});
