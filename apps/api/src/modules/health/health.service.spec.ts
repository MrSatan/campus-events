import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { HealthService } from './health.service.js';

describe('HealthService', () => {
  it('returns ok status when no indicators or all indicators are up', async () => {
    const baseService = new HealthService();
    const baseResult = await baseService.check();

    expect(baseResult.status).toBe('ok');
    expect(baseResult.service).toBe('campus-events-api');
    expect(baseResult.checks).toEqual({});

    const fullService = new HealthService([
      { check: async () => ({ name: 'db', status: 'up' }) },
      { check: async () => ({ name: 'redis', status: 'up' }) },
    ]);
    const fullResult = await fullService.check();

    expect(fullResult.status).toBe('ok');
    expect(fullResult['db']).toBe('up');
    expect(fullResult['redis']).toBe('up');
  });

  it('throws ServiceUnavailableException when any indicator reports down or rejects', async () => {
    const degradedService = new HealthService([
      { check: async () => ({ name: 'db', status: 'up' }) },
      { check: async () => ({ name: 'redis', status: 'down', error: 'Connection refused' }) },
    ]);

    await expect(degradedService.check()).rejects.toBeInstanceOf(ServiceUnavailableException);

    const throwingService = new HealthService([
      {
        check: async () => {
          throw new Error('Socket timeout');
        },
      },
    ]);

    await expect(throwingService.check()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
