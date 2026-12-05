import { Inject, Injectable, Optional, ServiceUnavailableException } from '@nestjs/common';
import { ErrorCode } from '@campus-events/shared';
import {
  HEALTH_INDICATORS,
  type HealthIndicator,
  type HealthIndicatorResult,
  type HealthStatusResponse,
} from './health.interface.js';

/**
 * Evaluates application liveness and any registered infrastructure probes (DB, Redis in Phase 2+).
 */
@Injectable()
export class HealthService {
  constructor(
    @Optional()
    @Inject(HEALTH_INDICATORS)
    private readonly indicators: readonly HealthIndicator[] = [],
  ) {}

  async check(): Promise<HealthStatusResponse> {
    const results = await Promise.all(this.indicators.map((indicator) => this.runProbe(indicator)));

    const checks: Record<string, 'up' | 'down'> = {};
    const topLevelStatuses: Record<string, 'up' | 'down'> = {};
    const failures: Record<string, string> = {};

    for (const result of results) {
      checks[result.name] = result.status;
      topLevelStatuses[result.name] = result.status;
      if (result.status === 'down' && result.error) {
        failures[result.name] = result.error;
      }
    }

    const isHealthy = results.every((result) => result.status === 'up');
    const payload: HealthStatusResponse = {
      ...topLevelStatuses,
      status: isHealthy ? 'ok' : 'error',
      service: 'campus-events-api',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      checks,
    };

    if (!isHealthy) {
      throw new ServiceUnavailableException({
        code: ErrorCode.SERVICE_UNAVAILABLE,
        message: 'یک یا چند سرویس زیرساختی در دسترس نیستند.',
        details: {
          ...payload,
          failures,
        },
      });
    }

    return payload;
  }

  private async runProbe(indicator: HealthIndicator): Promise<HealthIndicatorResult> {
    try {
      return await indicator.check();
    } catch (error) {
      return {
        name: 'unknown',
        status: 'down',
        error: error instanceof Error ? error.message : 'Health probe failed',
      };
    }
  }
}
