import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from './app.module.js';
import { configureApp } from './common/bootstrap/configure-app.js';
import { PrismaService } from './core/prisma/prisma.service.js';

describe('API Smoke Test', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    process.env['NODE_ENV'] = 'test';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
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

  it('supports register -> login -> GET /api/auth/me smoke flow', async () => {
    const email = `smoke-${randomUUID()}@test.local`;
    const password = 'SmokePass@1234';

    const registerRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ fullName: 'دانشجوی تست دود', email, password })
      .expect(201);

    expect(registerRes.body.user).toMatchObject({
      email,
      fullName: 'دانشجوی تست دود',
      role: 'STUDENT',
    });
    expect(registerRes.body.user.passwordHash).toBeUndefined();
    createdUserIds.push(registerRes.body.user.id);

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);

    expect(typeof loginRes.body.accessToken).toBe('string');

    const meRes = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.accessToken}`)
      .expect(200);

    expect(meRes.body).toMatchObject({
      id: registerRes.body.user.id,
      email,
      role: 'STUDENT',
    });
    expect(meRes.body.passwordHash).toBeUndefined();

    const myRegsRes = await request(app.getHttpServer())
      .get('/api/registrations/me')
      .set('Authorization', `Bearer ${loginRes.body.accessToken}`)
      .expect(200);

    expect(myRegsRes.body).toEqual({ items: [] });
  });

  it('GET /api/events returns 200 with paginated public catalog envelope', async () => {
    const response = await request(app.getHttpServer()).get('/api/events').expect(200);

    expect(Array.isArray(response.body.items)).toBe(true);
    expect(response.body.meta).toMatchObject({
      total: expect.any(Number),
      page: 1,
      limit: 12,
      totalPages: expect.any(Number),
    });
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
