import 'reflect-metadata';
import { ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { configureApp } from '../../common/bootstrap/configure-app.js';
import { AppConfigModule } from '../../core/config/app-config.module.js';
import { HealthController } from './health.controller.js';
import { HEALTH_INDICATORS } from './health.interface.js';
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

  it('GET /api/health returns 503 with standardized error envelope when a dependency is down', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppConfigModule],
      controllers: [HealthController],
      providers: [
        {
          provide: HEALTH_INDICATORS,
          useValue: [
            { check: async () => ({ name: 'db', status: 'down', error: 'Connection refused' }) },
            { check: async () => ({ name: 'redis', status: 'up' }) },
          ],
        },
        HealthService,
      ],
    }).compile();

    const app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    try {
      const response = await request(app.getHttpServer()).get('/api/health').expect(503);
      expect(response.body).toMatchObject({
        error: {
          code: 'SERVICE_UNAVAILABLE',
          statusCode: 503,
          details: {
            status: 'error',
            db: 'down',
            redis: 'up',
            checks: { db: 'down', redis: 'up' },
          },
        },
      });
    } finally {
      await app.close();
    }
  });
});
