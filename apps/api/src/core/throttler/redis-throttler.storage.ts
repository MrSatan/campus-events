import { Inject, Injectable } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import type { ThrottlerStorageRecord } from '@nestjs/throttler/dist/throttler-storage-record.interface.js';
import { REDIS_SERVICE } from '../redis/redis.constants.js';
import type { IRedisService } from '../redis/redis.interface.js';

const INCREMENT_LUA_SCRIPT = `
local hitsKey = KEYS[1]
local blockKey = KEYS[2]
local ttlMs = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local blockDurationMs = tonumber(ARGV[3])

local blockPttl = redis.call('PTTL', blockKey)
if blockPttl > 0 then
  local hits = tonumber(redis.call('GET', hitsKey) or limit)
  return { hits, blockPttl, 1, blockPttl }
end

local count = redis.call('INCR', hitsKey)
if count == 1 then
  redis.call('PEXPIRE', hitsKey, ttlMs)
end

local hitsPttl = redis.call('PTTL', hitsKey)
if hitsPttl < 0 then
  redis.call('PEXPIRE', hitsKey, ttlMs)
  hitsPttl = ttlMs
end

if count > limit then
  if blockDurationMs > 0 then
    redis.call('SET', blockKey, '1', 'PX', blockDurationMs)
    return { count, hitsPttl, 1, blockDurationMs }
  end
  return { count, hitsPttl, 1, hitsPttl }
end

return { count, hitsPttl, 0, 0 }
`;

function toPositiveIntegerSeconds(ms: number): number {
  if (!Number.isFinite(ms) || ms <= 0) {
    return 0;
  }
  return Math.max(1, Math.ceil(ms / 1000));
}

/**
 * Distributed Redis-backed `ThrottlerStorage` using an atomic Lua sliding/fixed-window script.
 */
@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  constructor(@Inject(REDIS_SERVICE) private readonly redisService: IRedisService) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const safeTtlMs = Math.max(1, Math.trunc(ttl));
    const safeLimit = Math.max(0, Math.trunc(limit));
    const safeBlockMs = Math.max(0, Math.trunc(blockDuration));

    const hitsKey = `throttle:${throttlerName}:${key}:hits`;
    const blockKey = `throttle:${throttlerName}:${key}:block`;

    const rawResult = await this.redisService.evalScript(
      INCREMENT_LUA_SCRIPT,
      [hitsKey, blockKey],
      [safeTtlMs, safeLimit, safeBlockMs],
    );

    if (!Array.isArray(rawResult) || rawResult.length < 4) {
      throw new Error('Unexpected response from Redis throttler Lua script.');
    }

    const totalHits = Number(rawResult[0]);
    const hitsPttlMs = Number(rawResult[1]);
    const isBlocked = Number(rawResult[2]) === 1;
    const blockPttlMs = Number(rawResult[3]);

    return {
      totalHits,
      timeToExpire: toPositiveIntegerSeconds(hitsPttlMs),
      isBlocked,
      timeToBlockExpire: isBlocked ? toPositiveIntegerSeconds(blockPttlMs) : 0,
    };
  }
}
