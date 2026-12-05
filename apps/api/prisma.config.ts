import { defineConfig, env } from 'prisma/config';
import { loadWorkspaceEnv } from './src/core/config/load-env.js';

loadWorkspaceEnv();

const isOfflineSchemaCommand =
  process.argv.includes('generate') || process.argv.includes('validate');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: isOfflineSchemaCommand
      ? process.env['DATABASE_URL'] || 'postgresql://build:build@127.0.0.1:5432/build'
      : env('DATABASE_URL'),
  },
});
