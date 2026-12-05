import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { REDIS_CLIENT, REDIS_SERVICE } from './redis.constants.js';
import { RedisService } from './redis.service.js';

const DEFAULT_DEV_REDIS_URL = 'redis://localhost:6379';

/**
 * Global Redis module providing `REDIS_CLIENT`, `RedisService`, and `REDIS_SERVICE`.
 */
@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): Redis => {
        const redisUrl = configService.get<string>('REDIS_URL') ?? DEFAULT_DEV_REDIS_URL;
        return new Redis(redisUrl, {
          lazyConnect: true,
          enableReadyCheck: true,
          enableOfflineQueue: false,
          connectTimeout: 5_000,
          commandTimeout: 5_000,
          maxRetriesPerRequest: 2,
          retryStrategy: (attempt) => Math.min(attempt * 200, 2_000),
        });
      },
    },
    RedisService,
    {
      provide: REDIS_SERVICE,
      useExisting: RedisService,
    },
  ],
  exports: [REDIS_CLIENT, RedisService, REDIS_SERVICE],
})
export class RedisModule {}
