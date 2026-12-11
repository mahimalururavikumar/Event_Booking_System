import { PrismaClient } from '@prisma/client';
import { env } from '../../src/config/env';

export function createTestPrismaClient(): PrismaClient {
  const url = env.DATABASE_URL_TEST ?? env.DATABASE_URL;
  return new PrismaClient({
    datasources: {
      db: { url },
    },
  });
}

export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Booking", "Event", "User" RESTART IDENTITY CASCADE;',
  );
}
