import { z } from 'zod';

const DEV_ACCESS_SECRET_FALLBACK = 'dev_access_secret_please_change_in_production_min_32_chars';
const DEV_REFRESH_SECRET_FALLBACK = 'dev_refresh_secret_please_change_in_production_min_32_chars';

/**
 * Validated runtime environment schema for `apps/api`.
 * Production enforces strict secrets and backing service URLs; local dev and tests allow safe fallbacks.
 */
export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    CORS_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),
    TRUST_PROXY: z.string().trim().optional(),
    DATABASE_URL: z.string().trim().min(1).optional(),
    REDIS_URL: z.string().trim().min(1).optional(),
    JWT_ACCESS_SECRET: z.string().min(32).default(DEV_ACCESS_SECRET_FALLBACK),
    JWT_REFRESH_SECRET: z.string().min(32).default(DEV_REFRESH_SECRET_FALLBACK),
    JWT_ACCESS_TTL: z.string().trim().min(1).default('15m'),
    JWT_REFRESH_TTL: z.string().trim().min(1).default('7d'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') {
      return;
    }

    if (!env.DATABASE_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL is required in production.',
      });
    }
    if (!env.REDIS_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['REDIS_URL'],
        message: 'REDIS_URL is required in production.',
      });
    }
    if (env.JWT_ACCESS_SECRET === DEV_ACCESS_SECRET_FALLBACK) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_ACCESS_SECRET'],
        message: 'JWT_ACCESS_SECRET must be overridden with a secure production value.',
      });
    }
    if (env.JWT_REFRESH_SECRET === DEV_REFRESH_SECRET_FALLBACK) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET must be overridden with a secure production value.',
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;
