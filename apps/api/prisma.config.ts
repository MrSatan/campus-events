import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { defineConfig, env } from 'prisma/config';

for (const envPath of [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../../.env')]) {
  if (existsSync(envPath)) {
    loadEnv({ path: envPath });
  }
}

const isOfflineSchemaCommand =
  process.argv.includes('generate') || process.argv.includes('validate');

const useCompiledSeed =
  existsSync(resolve(process.cwd(), 'dist/core/prisma/seed-cli.js')) &&
  !existsSync(resolve(process.cwd(), 'src/core/prisma/seed-data.ts'));

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: useCompiledSeed ? 'node dist/core/prisma/seed-cli.js' : 'tsx prisma/seed.ts',
  },
  datasource: {
    url: isOfflineSchemaCommand
      ? process.env['DATABASE_URL'] || 'postgresql://build:build@127.0.0.1:5432/build'
      : env('DATABASE_URL'),
  },
});
