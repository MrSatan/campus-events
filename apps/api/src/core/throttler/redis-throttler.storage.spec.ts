import { describe, expect, it, vi } from 'vitest';
import type { IRedisService } from '../redis/redis.interface.js';
import { RedisThrottlerStorage } from './redis-throttler.storage.js';

describe('RedisThrottlerStorage', () => {
  it('maps Redis Lua script results to ThrottlerStorageRecord with integer seconds', async () => {
    const evalScript = vi
      .fn()
      .mockResolvedValueOnce([3, 54_200, 0, 0])
      .mockResolvedValueOnce([11, 45_100, 1, 60_000]);

    const storage = new RedisThrottlerStorage({ evalScript } as unknown as IRedisService);

    const allowed = await storage.increment('key-1', 60_000, 10, 60_000, 'default');
    expect(allowed).toEqual({
      totalHits: 3,
      timeToExpire: 55,
      isBlocked: false,
      timeToBlockExpire: 0,
    });

    const blocked = await storage.increment('key-1', 60_000, 10, 60_000, 'default');
    expect(blocked).toEqual({
      totalHits: 11,
      timeToExpire: 46,
      isBlocked: true,
      timeToBlockExpire: 60,
    });
    expect(evalScript).toHaveBeenCalledTimes(2);
  });
});
