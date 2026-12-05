import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { HEALTH_INDICATORS } from './health.interface.js';
import { HealthService } from './health.service.js';
import { PostgresHealthIndicator } from './indicators/postgres.health-indicator.js';
import { RedisHealthIndicator } from './indicators/redis.health-indicator.js';

/**
 * Health check module wiring live PostgreSQL and Redis probes into `HealthService`.
 */
@Module({
  controllers: [HealthController],
  providers: [
    PostgresHealthIndicator,
    RedisHealthIndicator,
    {
      provide: HEALTH_INDICATORS,
      inject: [PostgresHealthIndicator, RedisHealthIndicator],
      useFactory: (
        postgresIndicator: PostgresHealthIndicator,
        redisIndicator: RedisHealthIndicator,
      ) => [postgresIndicator, redisIndicator],
    },
    HealthService,
  ],
  exports: [HealthService],
})
export class HealthModule {}
