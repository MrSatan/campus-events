import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { REDIS_SERVICE } from '../redis/redis.constants.js';
import type { IRedisService } from '../redis/redis.interface.js';
import { RedisThrottlerStorage } from './redis-throttler.storage.js';
import { THROTTLE_DEFAULT_LIMIT, THROTTLE_TTL_MS } from './throttle-presets.js';

/**
 * Configures global Redis-backed `@nestjs/throttler` limits (`100 req / 60s` default).
 */
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [REDIS_SERVICE],
      useFactory: (redisService: IRedisService) => ({
        errorMessage: 'تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.',
        throttlers: [
          {
            name: 'default',
            ttl: THROTTLE_TTL_MS,
            limit: THROTTLE_DEFAULT_LIMIT,
          },
        ],
        storage: new RedisThrottlerStorage(redisService),
      }),
    }),
  ],
  exports: [ThrottlerModule],
})
export class CoreThrottlerModule {}
