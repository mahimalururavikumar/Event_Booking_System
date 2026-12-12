import { PrismaClient } from '@prisma/client';
import { env } from '../src/config/env';
import { hashPassword } from '../src/utils/password';
import { createPrismaClient } from '../src/utils/prisma';

/**
 * Idempotently creates or updates the seeded ADMIN account from environment variables.
 */
export async function seedAdmin(
  prisma: PrismaClient,
  emailInput: string | undefined = env.ADMIN_EMAIL,
  passwordInput: string | undefined = env.ADMIN_PASSWORD,
): Promise<void> {
  if (!emailInput || !passwordInput) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be configured to seed admin');
  }

  const email = emailInput.trim().toLowerCase();
  const passwordHash = await hashPassword(passwordInput);

  await prisma.user.upsert({
    where: { email },
    update: {
      passwordHash,
      role: 'ADMIN',
    },
    create: {
      name: 'Admin',
      email,
      passwordHash,
      role: 'ADMIN',
    },
  });
}

async function runSeed(): Promise<void> {
  const prisma = createPrismaClient();
  try {
    await seedAdmin(prisma);
    console.log('Admin seed completed');
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runSeed().catch((err) => {
    console.error('Failed to seed admin:', err);
    process.exit(1);
  });
}
