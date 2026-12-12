import request from 'supertest';
import { Express } from 'express';
import { PrismaClient } from '@prisma/client';
import { seedAdmin } from '../../prisma/seed';

export async function registerAndLoginUser(
  app: Express,
  overrides: Partial<{ name: string; email: string; password: string }> = {},
): Promise<{ token: string; userId: string }> {
  const email = overrides.email ?? 'user@example.com';
  const password = overrides.password ?? 'StrongPassword1';
  const name = overrides.name ?? 'Test User';

  await request(app).post('/api/auth/register').send({ name, email, password });
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return { token: res.body.token as string, userId: res.body.user.id as string };
}

export async function seedAndLoginAdmin(
  app: Express,
  prisma: PrismaClient,
  email = 'admin@example.com',
  password = 'AdminPassword123',
): Promise<{ token: string; userId: string }> {
  await seedAdmin(prisma, email, password);
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return { token: res.body.token as string, userId: res.body.user.id as string };
}
