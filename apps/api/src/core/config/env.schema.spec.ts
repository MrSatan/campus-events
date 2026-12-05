import { describe, expect, it } from 'vitest';
import { envSchema } from './env.schema.js';

describe('envSchema', () => {
  it('allows local development defaults outside production', () => {
    const result = envSchema.safeParse({ NODE_ENV: 'development' });
    expect(result.success).toBe(true);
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
