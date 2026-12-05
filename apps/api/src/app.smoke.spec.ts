import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from './app.module.js';
import { configureApp } from './common/bootstrap/configure-app.js';

describe('API Smoke Test', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env['NODE_ENV'] = 'test';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health returns 200 with db and redis up', async () => {
    const response = await request(app.getHttpServer()).get('/api/health').expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'campus-events-api',
      db: 'up',
      redis: 'up',
      checks: {
        db: 'up',
        redis: 'up',
      },
    });
    expect(typeof response.body.timestamp).toBe('string');
  });

  it('returns standardized ApiErrorResponse envelope on unknown routes', async () => {
    const response = await request(app.getHttpServer()).get('/api/does-not-exist').expect(404);

    expect(response.body).toMatchObject({
      error: {
        code: 'NOT_FOUND',
        statusCode: 404,
        path: '/api/does-not-exist',
      },
    });
  });
});
