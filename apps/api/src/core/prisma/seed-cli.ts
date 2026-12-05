import { executeSeedFromEnv } from './seed-data.js';

executeSeedFromEnv().catch((error: unknown) => {
  console.error('Database seed failed:', error);
  process.exitCode = 1;
});
