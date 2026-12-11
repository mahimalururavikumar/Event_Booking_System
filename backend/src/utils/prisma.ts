import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

/**
 * Creates a PrismaClient bound to the given database URL, defaulting to the
 * test database URL when NODE_ENV is 'test'.
 */
export function createPrismaClient(databaseUrl?: string): PrismaClient {
  const url =
    databaseUrl ??
    (env.NODE_ENV === 'test' && env.DATABASE_URL_TEST ? env.DATABASE_URL_TEST : env.DATABASE_URL);

  return new PrismaClient({
    datasources: {
      db: { url },
    },
  });
}
