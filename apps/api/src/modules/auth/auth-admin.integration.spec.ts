import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ErrorCode, Role } from '@campus-events/shared';
import request, { type Response as SupertestResponse } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../../app.module.js';
import { configureApp } from '../../common/bootstrap/configure-app.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import { REDIS_SERVICE } from '../../core/redis/redis.constants.js';
import { RedisService } from '../../core/redis/redis.service.js';
import { Role as PrismaRole } from '../../generated/prisma/client.js';
import { REFRESH_TOKEN_COOKIE_NAME } from './auth.controller.js';
import { PasswordService } from './password.service.js';

function getSetCookieHeaders(response: SupertestResponse): string[] {
  const raw = response.headers['set-cookie'];
  if (!raw) {
    return [];
  }
  return Array.isArray(raw) ? raw : [raw];
}

function extractRefreshCookiePair(response: SupertestResponse): string {
  const cookies = getSetCookieHeaders(response);
  const match = cookies.find((cookie) => cookie.startsWith(`${REFRESH_TOKEN_COOKIE_NAME}=`));
  if (!match) {
    throw new Error(`Expected ${REFRESH_TOKEN_COOKIE_NAME} cookie in response`);
  }
  return match.split(';')[0] ?? match;
}

async function clearRedisKeysByPrefix(redis: RedisService, pattern: string): Promise<void> {
  const client = redis.getClient();
  let cursor = '0';
  do {
    const [nextCursor, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
    cursor = nextCursor;
    if (keys.length > 0) {
      await client.del(...keys);
    }
  } while (cursor !== '0');
}

describe('Auth, RBAC, Rate Limit, Idempotency & Admin Integration (Phase 3)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  let passwordService: PasswordService;

  const createdUserIds: string[] = [];
  const createdIdempKeys: string[] = [];
  const runSuffix = randomUUID();

  let adminUserId: string;
  const adminEmail = `admin-${runSuffix}@test.local`;
  const testPassword = 'TestPassword@123';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    redis = app.get<RedisService>(REDIS_SERVICE);
    passwordService = app.get(PasswordService);

    await clearRedisKeysByPrefix(redis, 'throttle:*');

    const passwordHash = await passwordService.hashPassword(testPassword);
    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        fullName: `مدیر تست ${runSuffix.slice(0, 6)}`,
        passwordHash,
        role: PrismaRole.ADMIN,
      },
      select: { id: true },
    });
    adminUserId = admin.id;
    createdUserIds.push(admin.id);
  });

  afterAll(async () => {
    await clearRedisKeysByPrefix(redis, 'throttle:*');
    for (const key of createdIdempKeys) {
      await clearRedisKeysByPrefix(redis, `idemp:*:${key}`);
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await app.close();
  });

  it('registers a student, prevents duplicate emails, and verifies login/refresh/logout revocation', async () => {
    const studentEmail = `student-${runSuffix}@test.local`;

    const badValidation = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ fullName: 'ا', email: 'not-an-email', password: '123' })
      .expect(400);
    expect(badValidation.body.error.code).toBe(ErrorCode.VALIDATION_ERROR);

    const registerRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'دانشجوی اول تست',
        email: `  ${studentEmail.toUpperCase()}  `,
        password: testPassword,
      })
      .expect(201);

    expect(registerRes.body.user).toMatchObject({
      email: studentEmail,
      fullName: 'دانشجوی اول تست',
      role: Role.STUDENT,
    });
    expect('passwordHash' in registerRes.body.user).toBe(false);
    expect(typeof registerRes.body.accessToken).toBe('string');
    createdUserIds.push(registerRes.body.user.id);

    const registerCookies = getSetCookieHeaders(registerRes);
    const refreshCookieMeta = registerCookies.find((c) =>
      c.startsWith(`${REFRESH_TOKEN_COOKIE_NAME}=`),
    );
    expect(refreshCookieMeta).toContain('HttpOnly');
    expect(refreshCookieMeta).toContain('Path=/api/auth');

    const dupRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'تکراری',
        email: studentEmail,
        password: testPassword,
      })
      .expect(409);
    expect(dupRes.body.error.code).toBe(ErrorCode.EMAIL_ALREADY_EXISTS);

    const wrongLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: studentEmail, password: 'WrongPassword@1' })
      .expect(401);
    expect(wrongLogin.body.error.code).toBe(ErrorCode.INVALID_CREDENTIALS);

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: studentEmail, password: testPassword })
      .expect(200);
    expect('passwordHash' in loginRes.body.user).toBe(false);

    const accessToken = loginRes.body.accessToken as string;
    const initialRefreshCookie = extractRefreshCookiePair(loginRes);

    const meRes = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(meRes.body).toMatchObject({
      id: registerRes.body.user.id,
      email: studentEmail,
      role: Role.STUDENT,
    });
    expect('passwordHash' in meRes.body).toBe(false);

    await request(app.getHttpServer()).get('/api/auth/me').expect(401);

    const refreshRes = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', [initialRefreshCookie])
      .expect(200);
    const rotatedAccessToken = refreshRes.body.accessToken as string;
    const rotatedRefreshCookie = extractRefreshCookiePair(refreshRes);
    expect(rotatedRefreshCookie).not.toBe(initialRefreshCookie);

    const replayRefreshRes = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', [initialRefreshCookie])
      .expect(401);
    expect(replayRefreshRes.body.error.code).toBe(ErrorCode.TOKEN_REVOKED);

    const logoutRes = await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${rotatedAccessToken}`)
      .set('Cookie', [rotatedRefreshCookie])
      .expect(200);
    expect(logoutRes.body).toEqual({ success: true });

    const afterLogoutMe = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${rotatedAccessToken}`)
      .expect(401);
    expect(afterLogoutMe.body.error.code).toBe(ErrorCode.TOKEN_REVOKED);

    const afterLogoutRefresh = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', [rotatedRefreshCookie])
      .expect(401);
    expect(afterLogoutRefresh.body.error.code).toBe(ErrorCode.TOKEN_REVOKED);
  });

  it('enforces strict RBAC matrix and Admin user listing + role updates', async () => {
    const studentEmail = `rbac-std-${runSuffix}@test.local`;
    const studentRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ fullName: 'زهرا دانشجو', email: studentEmail, password: testPassword })
      .expect(201);
    const studentId = studentRes.body.user.id as string;
    const studentToken = studentRes.body.accessToken as string;
    const studentCookie = extractRefreshCookiePair(studentRes);
    createdUserIds.push(studentId);

    const orgEmail = `rbac-org-${runSuffix}@test.local`;
    const passwordHash = await passwordService.hashPassword(testPassword);
    const org = await prisma.user.create({
      data: {
        email: orgEmail,
        fullName: 'برگزارکننده RBAC',
        passwordHash,
        role: PrismaRole.ORGANIZER,
      },
      select: { id: true },
    });
    createdUserIds.push(org.id);

    const orgLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: orgEmail, password: testPassword })
      .expect(200);
    const orgToken = orgLogin.body.accessToken as string;

    const adminLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: adminEmail, password: testPassword })
      .expect(200);
    const adminToken = adminLogin.body.accessToken as string;

    await request(app.getHttpServer()).get('/api/admin/users').expect(401);

    const studentBlockedList = await request(app.getHttpServer())
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(403);
    expect(studentBlockedList.body.error.code).toBe(ErrorCode.FORBIDDEN);

    await request(app.getHttpServer())
      .patch(`/api/admin/users/${studentId}/role`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ role: Role.ADMIN })
      .expect(403);

    const orgBlockedList = await request(app.getHttpServer())
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${orgToken}`)
      .expect(403);
    expect(orgBlockedList.body.error.code).toBe(ErrorCode.FORBIDDEN);

    await request(app.getHttpServer())
      .patch(`/api/admin/users/${studentId}/role`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ role: Role.ORGANIZER })
      .expect(403);

    const adminList = await request(app.getHttpServer())
      .get('/api/admin/users')
      .query({ search: 'زهرا', role: Role.STUDENT, page: 1, limit: 10 })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(adminList.body.items.length).toBeGreaterThanOrEqual(1);
    const foundStudent = (adminList.body.items as Array<Record<string, unknown>>).find(
      (item) => item['id'] === studentId,
    );
    expect(foundStudent).toBeDefined();
    expect('passwordHash' in (foundStudent ?? {})).toBe(false);
    expect(adminList.body.stats).toMatchObject({
      totalUsers: expect.any(Number),
      totalOrganizers: expect.any(Number),
      upcomingEvents: expect.any(Number),
    });

    const selfDemote = await request(app.getHttpServer())
      .patch(`/api/admin/users/${adminUserId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: Role.STUDENT })
      .expect(409);
    expect(selfDemote.body.error.code).toBe(ErrorCode.CANNOT_CHANGE_OWN_ROLE);

    const notFound = await request(app.getHttpServer())
      .patch(`/api/admin/users/${randomUUID()}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: Role.ORGANIZER })
      .expect(404);
    expect(notFound.body.error.code).toBe(ErrorCode.USER_NOT_FOUND);

    const promoted = await request(app.getHttpServer())
      .patch(`/api/admin/users/${studentId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: Role.ORGANIZER })
      .expect(200);
    expect(promoted.body).toMatchObject({ id: studentId, role: Role.ORGANIZER });

    const refreshedStudent = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', [studentCookie])
      .expect(200);
    expect(refreshedStudent.body.user.role).toBe(Role.ORGANIZER);
  });

  it('replays identical idempotent responses and rejects mismatched payloads with 422', async () => {
    const adminLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: adminEmail, password: testPassword })
      .expect(200);
    const adminToken = adminLogin.body.accessToken as string;

    const regKey = randomUUID();
    createdIdempKeys.push(regKey);
    const regEmail = `idemp-${runSuffix}@test.local`;

    const firstReg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('Idempotency-Key', regKey)
      .send({ fullName: 'کاربر یکتا', email: regEmail, password: testPassword })
      .expect(201);
    const targetUserId = firstReg.body.user.id as string;
    createdUserIds.push(targetUserId);

    const replayReg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('Idempotency-Key', regKey)
      .send({ fullName: 'کاربر یکتا', email: regEmail, password: testPassword })
      .expect(201);
    expect(replayReg.headers['idempotent-replayed']).toBe('true');
    expect(replayReg.body).toEqual(firstReg.body);

    const badKey = await request(app.getHttpServer())
      .patch(`/api/admin/users/${targetUserId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', 'short')
      .send({ role: Role.ORGANIZER })
      .expect(400);
    expect(badKey.body.error.code).toBe(ErrorCode.INVALID_IDEMPOTENCY_KEY);

    const roleKey = randomUUID();
    createdIdempKeys.push(roleKey);

    const firstPatch = await request(app.getHttpServer())
      .patch(`/api/admin/users/${targetUserId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', roleKey)
      .send({ role: Role.ORGANIZER })
      .expect(200);

    const replayPatch = await request(app.getHttpServer())
      .patch(`/api/admin/users/${targetUserId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', roleKey)
      .send({ role: Role.ORGANIZER })
      .expect(200);
    expect(replayPatch.headers['idempotent-replayed']).toBe('true');
    expect(replayPatch.body).toEqual(firstPatch.body);

    const mismatchPatch = await request(app.getHttpServer())
      .patch(`/api/admin/users/${targetUserId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', roleKey)
      .send({ role: Role.ADMIN })
      .expect(422);
    expect(mismatchPatch.body.error.code).toBe(ErrorCode.IDEMPOTENCY_PAYLOAD_MISMATCH);

    const selfErrKey = randomUUID();
    createdIdempKeys.push(selfErrKey);
    const firstSelfErr = await request(app.getHttpServer())
      .patch(`/api/admin/users/${adminUserId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', selfErrKey)
      .send({ role: Role.STUDENT })
      .expect(409);
    expect(firstSelfErr.body.error.code).toBe(ErrorCode.CANNOT_CHANGE_OWN_ROLE);

    const replaySelfErr = await request(app.getHttpServer())
      .patch(`/api/admin/users/${adminUserId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', selfErrKey)
      .send({ role: Role.STUDENT })
      .expect(409);
    expect(replaySelfErr.headers['idempotent-replayed']).toBe('true');
    expect(replaySelfErr.body.error.code).toBe(ErrorCode.CANNOT_CHANGE_OWN_ROLE);
  });

  it('enforces Redis-backed strict rate limit (429 RATE_LIMIT_EXCEEDED) on burst login attempts', async () => {
    await clearRedisKeysByPrefix(redis, 'throttle:*');

    for (let i = 0; i < 10; i++) {
      const attempt = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'nobody@test.local', password: 'WrongPassword@1' })
        .expect(401);
      expect(attempt.headers['x-ratelimit-limit']).toBe('10');
    }

    const throttled = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'nobody@test.local', password: 'WrongPassword@1' })
      .expect(429);

    expect(throttled.body.error.code).toBe(ErrorCode.RATE_LIMIT_EXCEEDED);
    expect(throttled.headers['retry-after']).toBeDefined();
  });
});
