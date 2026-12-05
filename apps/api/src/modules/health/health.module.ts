import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { HEALTH_INDICATORS } from './health.interface.js';
import { HealthService } from './health.service.js';

/**
 * Health check module; Phase 2 registers PostgreSQL and Redis indicators via `HEALTH_INDICATORS`.
 */
@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: HEALTH_INDICATORS,
      useValue: [],
    },
    HealthService,
  ],
  exports: [HealthService],
})
export class HealthModule {}
