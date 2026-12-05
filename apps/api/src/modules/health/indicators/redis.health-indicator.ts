import { Inject, Injectable } from '@nestjs/common';
import { withTimeout } from '../../../common/utils/with-timeout.js';
import { REDIS_SERVICE } from '../../../core/redis/redis.constants.js';
import type { IRedisService } from '../../../core/redis/redis.interface.js';
import type { HealthIndicator, HealthIndicatorResult } from '../health.interface.js';

const REDIS_PROBE_TIMEOUT_MS = 2_500;

/**
 * Verifies live Redis connectivity (`PING` -> `PONG`) for `GET /api/health`.
 */
@Injectable()
export class RedisHealthIndicator implements HealthIndicator {
  constructor(@Inject(REDIS_SERVICE) private readonly redisService: IRedisService) {}

  async check(): Promise<HealthIndicatorResult> {
    try {
      const response = await withTimeout(
        this.redisService.ping(),
        REDIS_PROBE_TIMEOUT_MS,
        'Redis health probe timed out',
      );
      if (response !== 'PONG') {
        return {
          name: 'redis',
          status: 'down',
          error: `Unexpected Redis PING reply: ${response}`,
        };
      }
      return { name: 'redis', status: 'up' };
    } catch (error) {
      return {
        name: 'redis',
        status: 'down',
        error: error instanceof Error ? error.message : 'Redis unavailable',
      };
    }
  }
}
