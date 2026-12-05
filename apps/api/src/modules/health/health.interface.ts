/**
 * Injection token for pluggable dependency health indicators (PostgreSQL, Redis, etc.).
 */
export const HEALTH_INDICATORS = Symbol('HEALTH_INDICATORS');

/**
 * Result returned by a single dependency health probe.
 */
export interface HealthIndicatorResult {
  name: string;
  status: 'up' | 'down';
  error?: string;
}

/**
 * Contract for dependency health probes registered in `HealthModule`.
 */
export interface HealthIndicator {
  check(): Promise<HealthIndicatorResult>;
}

/**
 * Response contract for `GET /api/health`.
 */
export interface HealthStatusResponse {
  status: 'ok' | 'error';
  service: string;
  timestamp: string;
  uptimeSeconds: number;
  checks: Record<string, 'up' | 'down'>;
  [indicatorKey: string]: unknown;
}
