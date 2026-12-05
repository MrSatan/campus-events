import { Controller, Get } from '@nestjs/common';
import type { HealthStatusResponse } from './health.interface.js';
import { HealthService } from './health.service.js';

/**
 * Exposes `GET /api/health` for container healthchecks, CI gates, and uptime monitoring.
 */
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  check(): Promise<HealthStatusResponse> {
    return this.healthService.check();
  }
}
