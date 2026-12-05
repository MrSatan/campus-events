import { Injectable } from '@nestjs/common';
import { withTimeout } from '../../../common/utils/with-timeout.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import type { HealthIndicator, HealthIndicatorResult } from '../health.interface.js';

const DB_PROBE_TIMEOUT_MS = 2_500;

/**
 * Verifies live PostgreSQL connectivity (`SELECT 1`) for `GET /api/health`.
 */
@Injectable()
export class PostgresHealthIndicator implements HealthIndicator {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthIndicatorResult> {
    try {
      await withTimeout(
        this.prisma.ping(),
        DB_PROBE_TIMEOUT_MS,
        'PostgreSQL health probe timed out',
      );
      return { name: 'db', status: 'up' };
    } catch (error) {
      return {
        name: 'db',
        status: 'down',
        error: error instanceof Error ? error.message : 'PostgreSQL unavailable',
      };
    }
  }
}
