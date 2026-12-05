import { describe, expect, it } from 'vitest';
import { envSchema } from './env.schema.js';

describe('envSchema', () => {
  it('allows local development defaults outside production', () => {
    const result = envSchema.safeParse({ NODE_ENV: 'development' });
    expect(result.success).toBe(true);
  });

  it('accepts optional TRUST_PROXY override in production config', () => {
    const result = envSchema.safeParse({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://campus:secret@postgres:5432/campus_events',
      REDIS_URL: 'redis://:secret@redis:6379',
      JWT_ACCESS_SECRET: 'prod_access_secret_with_more_than_32_characters_here',
      JWT_REFRESH_SECRET: 'prod_refresh_secret_with_more_than_32_characters_here',
      TRUST_PROXY: '1',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.TRUST_PROXY).toBe('1');
    }
  });

  it('rejects missing DB/Redis URLs and default fallback secrets in production', () => {
    const result = envSchema.safeParse({ NODE_ENV: 'production' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path.join('.'));
      expect(paths).toContain('DATABASE_URL');
      expect(paths).toContain('REDIS_URL');
      expect(paths).toContain('JWT_ACCESS_SECRET');
      expect(paths).toContain('JWT_REFRESH_SECRET');
    }
  });
});
