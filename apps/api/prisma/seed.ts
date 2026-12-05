import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { loadWorkspaceEnv } from '../src/core/config/load-env.js';
import { seedDatabase } from '../src/core/prisma/seed-data.js';
import { PrismaClient } from '../src/generated/prisma/client.js';

loadWorkspaceEnv();

async function main(): Promise<void> {
  const databaseUrl = process.env['DATABASE_URL'];
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required to seed the database.');
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const summary = await seedDatabase(prisma);
    process.stdout.write(
      `Seeded Campus Events database (${summary.users} users, ${summary.events} events, ${summary.registrations} registrations).\n`,
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('Database seed failed:', error);
  process.exitCode = 1;
});
