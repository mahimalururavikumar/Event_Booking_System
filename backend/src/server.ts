import { createApp } from './app';
import { env } from './config/env';
import { SystemClock } from './utils/clock';
import { createPrismaClient } from './utils/prisma';

async function main(): Promise<void> {
  const prisma = createPrismaClient();
  await prisma.$connect();

  const app = createApp({
    prisma,
    clock: new SystemClock(),
    corsOrigin: env.CORS_ORIGIN,
  });

  const server = app.listen(env.PORT, () => {
    console.log(`Server listening on port ${env.PORT}`);
  });

  const shutdown = async (): Promise<void> => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
