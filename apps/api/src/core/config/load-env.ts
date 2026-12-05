import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';

/**
 * Loads `.env` from either package cwd or workspace root without overriding existing environment variables.
 */
export function loadWorkspaceEnv(): void {
  for (const envPath of [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../../.env')]) {
    if (existsSync(envPath)) {
      loadEnv({ path: envPath });
    }
  }
}
