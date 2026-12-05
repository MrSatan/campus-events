import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ErrorCode, EventCategory, EventStatus, RegistrationStatus } from '@campus-events/shared';
import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../../app.module.js';
import { configureApp } from '../../common/bootstrap/configure-app.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import { REDIS_SERVICE } from '../../core/redis/redis.constants.js';
import { RedisService } from '../../core/redis/redis.service.js';
import {
  EventCategory as PrismaEventCategory,
  EventStatus as PrismaEventStatus,
  RegistrationStatus as PrismaRegistrationStatus,
  Role as PrismaRole,
} from '../../generated/prisma/client.js';
import { PasswordService } from '../auth/password.service.js';
import { PUBLIC_EVENTS_VERSION_KEY } from './events-cache.service.js';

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

describe('Events Management & Public Catalog Integration (Phase 4)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  let passwordService: PasswordService;

  const runSuffix = randomUUID();
  const testPassword = 'EventPass@1234';
  const createdUserIds: string[] = [];
  const createdEventIds: string[] = [];
  const createdIdempKeys: string[] = [];

  let organizerAId: string;
  let organizerAToken: string;
  let organizerBToken: string;
  let student1Id: string;
  let student1Token: string;
  let student2Id: string;
  let student2Token: string;
  let student3Id: string;
  let student4Id: string;
  let adminToken: string;

  async function loginUser(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: testPassword })
      .expect(200);
    return res.body.accessToken as string;
  }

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
    await clearRedisKeysByPrefix(redis, 'events:public:*');

    const passwordHash = await passwordService.hashPassword(testPassword);

    const [orgA, orgB, admin, std1, std2, std3, std4] = await Promise.all([
      prisma.user.create({
        data: {
          email: `org-a-${runSuffix}@test.local`,
          fullName: 'دکتر الف',
          passwordHash,
          role: PrismaRole.ORGANIZER,
        },
        select: { id: true, email: true },
      }),
      prisma.user.create({
        data: {
          email: `org-b-${runSuffix}@test.local`,
          fullName: 'مهندس ب',
          passwordHash,
          role: PrismaRole.ORGANIZER,
        },
        select: { id: true, email: true },
      }),
      prisma.user.create({
        data: {
          email: `admin-${runSuffix}@test.local`,
          fullName: 'مدیر رویداد',
          passwordHash,
          role: PrismaRole.ADMIN,
        },
        select: { id: true, email: true },
      }),
      prisma.user.create({
        data: {
          email: `std1-${runSuffix}@test.local`,
          fullName: 'دانشجو یک',
          passwordHash,
          role: PrismaRole.STUDENT,
        },
        select: { id: true, email: true },
      }),
      prisma.user.create({
        data: {
          email: `std2-${runSuffix}@test.local`,
          fullName: 'دانشجو دو',
          passwordHash,
          role: PrismaRole.STUDENT,
        },
        select: { id: true, email: true },
      }),
      prisma.user.create({
        data: {
          email: `std3-${runSuffix}@test.local`,
          fullName: 'دانشجو سه',
          passwordHash,
          role: PrismaRole.STUDENT,
        },
        select: { id: true, email: true },
      }),
      prisma.user.create({
        data: {
          email: `std4-${runSuffix}@test.local`,
          fullName: 'دانشجو چهار',
          passwordHash,
          role: PrismaRole.STUDENT,
        },
        select: { id: true, email: true },
      }),
    ]);

    createdUserIds.push(orgA.id, orgB.id, admin.id, std1.id, std2.id, std3.id, std4.id);
    organizerAId = orgA.id;
    student1Id = std1.id;
    student2Id = std2.id;
    student3Id = std3.id;
    student4Id = std4.id;

    [organizerAToken, organizerBToken, adminToken, student1Token, student2Token] =
      await Promise.all([
        loginUser(orgA.email),
        loginUser(orgB.email),
        loginUser(admin.email),
        loginUser(std1.email),
        loginUser(std2.email),
      ]);
  });

  afterAll(async () => {
    await clearRedisKeysByPrefix(redis, 'throttle:*');
    await clearRedisKeysByPrefix(redis, 'events:public:*');
    for (const key of createdIdempKeys) {
      await clearRedisKeysByPrefix(redis, `idemp:*:${key}`);
    }
    if (createdEventIds.length > 0) {
      await prisma.event.deleteMany({ where: { id: { in: createdEventIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await app.close();
  });

  it('enforces RBAC, Organizer CRUD + mine listing, cross-organizer 403 NOT_EVENT_OWNER, and R7 immediate cache invalidation', async () => {
    const startsAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);
    const uniqueTitle = `کارگاه جامع معماری ${runSuffix.slice(0, 8)}`;

    const payload = {
      title: uniqueTitle,
      description: 'توضیحات کامل درباره معماری رویدادها و کنترل دسترسی در سامانه دانشگاه.',
      category: EventCategory.WORKSHOP,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      location: 'تالار ابن‌سینا',
      capacity: 15,
    };

    // Unauthenticated & Student/Admin blocked from Organizer routes
    await request(app.getHttpServer()).post('/api/events').send(payload).expect(401);
    await request(app.getHttpServer()).get('/api/events/mine').expect(401);

    const studentCreate = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${student1Token}`)
      .send(payload)
      .expect(403);
    expect(studentCreate.body.error.code).toBe(ErrorCode.FORBIDDEN);

    const adminCreate = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(403);
    expect(adminCreate.body.error.code).toBe(ErrorCode.FORBIDDEN);

    await request(app.getHttpServer())
      .get('/api/events/mine')
      .set('Authorization', `Bearer ${student1Token}`)
      .expect(403);

    // Organizer A creates event
    const createRes = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerAToken}`)
      .send(payload)
      .expect(201);

    const eventId = createRes.body.id as string;
    createdEventIds.push(eventId);
    expect(createRes.body).toMatchObject({
      organizerId: organizerAId,
      title: uniqueTitle,
      category: EventCategory.WORKSHOP,
      capacity: 15,
      status: EventStatus.PUBLISHED,
      cancelledAt: null,
    });

    // Cross-organizer isolation: Organizer B gets 403 NOT_EVENT_OWNER on edit & cancel
    const orgBEdit = await request(app.getHttpServer())
      .patch(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${organizerBToken}`)
      .send({ title: 'ویرایش غیرمجاز توسط دیگران' })
      .expect(403);
    expect(orgBEdit.body.error.code).toBe(ErrorCode.NOT_EVENT_OWNER);

    const orgBCancel = await request(app.getHttpServer())
      .patch(`/api/events/${eventId}/cancel`)
      .set('Authorization', `Bearer ${organizerBToken}`)
      .expect(403);
    expect(orgBCancel.body.error.code).toBe(ErrorCode.NOT_EVENT_OWNER);

    // Student also receives 403 on edit & cancel
    await request(app.getHttpServer())
      .patch(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ capacity: 20 })
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/api/events/${eventId}/cancel`)
      .set('Authorization', `Bearer ${student1Token}`)
      .expect(403);

    // Organizer A edits own event
    const updatedTitle = `${uniqueTitle} - ویرایش‌شده`;
    const editRes = await request(app.getHttpServer())
      .patch(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${organizerAToken}`)
      .send({ title: updatedTitle, capacity: 25 })
      .expect(200);
    expect(editRes.body.title).toBe(updatedTitle);
    expect(editRes.body.capacity).toBe(25);

    // Warm public catalog cache for this search query (verifies R7 cache invalidation next)
    const publicSearchBefore = await request(app.getHttpServer())
      .get('/api/events')
      .query({ search: uniqueTitle, category: EventCategory.WORKSHOP })
      .expect(200);
    expect(publicSearchBefore.body.items).toHaveLength(1);
    expect(publicSearchBefore.body.items[0]).toMatchObject({
      id: eventId,
      title: updatedTitle,
      organizerName: 'دکتر الف',
      confirmedCount: 0,
      remainingCapacity: 25,
      myRegistration: null,
    });

    // Organizer A cancels own event with Idempotency-Key -> R7: immediately disappears from GET /api/events
    const cancelIdempKey = randomUUID();
    createdIdempKeys.push(cancelIdempKey);
    const cancelRes = await request(app.getHttpServer())
      .patch(`/api/events/${eventId}/cancel`)
      .set('Authorization', `Bearer ${organizerAToken}`)
      .set('Idempotency-Key', cancelIdempKey)
      .expect(200);
    expect(cancelRes.body.status).toBe(EventStatus.CANCELLED);
    expect(cancelRes.body.cancelledAt).not.toBeNull();

    // Replaying cancel with same Idempotency-Key returns 200 Idempotent-Replayed instead of 409
    const replayCancelRes = await request(app.getHttpServer())
      .patch(`/api/events/${eventId}/cancel`)
      .set('Authorization', `Bearer ${organizerAToken}`)
      .set('Idempotency-Key', cancelIdempKey)
      .expect(200);
    expect(replayCancelRes.headers['idempotent-replayed']).toBe('true');
    expect(replayCancelRes.body).toEqual(cancelRes.body);

    // Double cancel with a new request (no idempotency key) rejected with 409 EVENT_ALREADY_CANCELLED
    const doubleCancel = await request(app.getHttpServer())
      .patch(`/api/events/${eventId}/cancel`)
      .set('Authorization', `Bearer ${organizerAToken}`)
      .expect(409);
    expect(doubleCancel.body.error.code).toBe(ErrorCode.EVENT_ALREADY_CANCELLED);

    // Editing cancelled event rejected with 409 EVENT_CANCELLED
    const editCancelled = await request(app.getHttpServer())
      .patch(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${organizerAToken}`)
      .send({ title: 'تلاش برای ویرایش رویداد لغوشده' })
      .expect(409);
    expect(editCancelled.body.error.code).toBe(ErrorCode.EVENT_CANCELLED);

    // Public catalog immediately excludes cancelled event despite earlier warm cache
    const publicSearchAfter = await request(app.getHttpServer())
      .get('/api/events')
      .query({ search: uniqueTitle, category: EventCategory.WORKSHOP })
      .expect(200);
    expect(publicSearchAfter.body.items).toHaveLength(0);

    // Organizer mine route still returns the cancelled event with counts
    const mineRes = await request(app.getHttpServer())
      .get('/api/events/mine')
      .set('Authorization', `Bearer ${organizerAToken}`)
      .expect(200);
    const mineMatch = (mineRes.body.items as Array<Record<string, unknown>>).find(
      (item) => item['id'] === eventId,
    );
    expect(mineMatch).toMatchObject({
      id: eventId,
      status: EventStatus.CANCELLED,
      confirmedCount: 0,
      waitlistedCount: 0,
      remainingCapacity: 25,
    });

    // Detail endpoint still returns cancelled event for My Events inspection; missing UUID -> 404
    const detailCancelled = await request(app.getHttpServer())
      .get(`/api/events/${eventId}`)
      .expect(200);
    expect(detailCancelled.body.status).toBe(EventStatus.CANCELLED);

    const missingDetail = await request(app.getHttpServer())
      .get(`/api/events/${randomUUID()}`)
      .expect(404);
    expect(missingDetail.body.error.code).toBe(ErrorCode.EVENT_NOT_FOUND);

    // Past published event is excluded from public catalog GET /api/events, but included in /mine & /:id
    const pastSearchTag = `PAST-${runSuffix.slice(0, 6)}`;
    const pastCreate = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerAToken}`)
      .send({
        title: `رویداد گذشته ${pastSearchTag}`,
        description: 'رویداد برگزارشده برای بررسی عدم نمایش در کاتالوگ رویدادهای پیش‌رو.',
        category: EventCategory.SEMINAR,
        startsAt: new Date(Date.now() - 3 * 3_600_000).toISOString(),
        endsAt: new Date(Date.now() - 1 * 3_600_000).toISOString(),
        location: 'سالن جلسات',
        capacity: 10,
      })
      .expect(201);
    createdEventIds.push(pastCreate.body.id as string);

    const pastPublicList = await request(app.getHttpServer())
      .get('/api/events')
      .query({ search: pastSearchTag })
      .expect(200);
    expect(pastPublicList.body.items).toHaveLength(0);

    const pastMineList = await request(app.getHttpServer())
      .get('/api/events/mine')
      .set('Authorization', `Bearer ${organizerAToken}`)
      .expect(200);
    expect(
      (pastMineList.body.items as Array<Record<string, unknown>>).some(
        (item) => item['id'] === pastCreate.body.id,
      ),
    ).toBe(true);
  });

  it('enforces R6 capacity reduction rejection and FIFO waitlist promotion on capacity increase, plus isolated cache overlay', async () => {
    const startsAt = new Date(Date.now() + 96 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);
    const searchToken = `R6FIFO-${runSuffix.slice(0, 8)}`;

    const event = await prisma.event.create({
      data: {
        organizerId: organizerAId,
        title: `سمینار ${searchToken}`,
        description: 'رویداد تست قانون R6 و ایزوله‌سازی کش عمومی در ردیس',
        category: PrismaEventCategory.SEMINAR,
        startsAt,
        endsAt,
        location: 'آمفی‌تئاتر مرکزی',
        capacity: 2,
        status: PrismaEventStatus.PUBLISHED,
      },
      select: { id: true },
    });
    createdEventIds.push(event.id);

    const baseTime = new Date(Date.now() - 60_000);
    await prisma.registration.createMany({
      data: [
        {
          eventId: event.id,
          userId: student1Id,
          status: PrismaRegistrationStatus.CONFIRMED,
          createdAt: new Date(baseTime.getTime() + 1_000),
        },
        {
          eventId: event.id,
          userId: student4Id,
          status: PrismaRegistrationStatus.CONFIRMED,
          createdAt: new Date(baseTime.getTime() + 2_000),
        },
        {
          eventId: event.id,
          userId: student2Id,
          status: PrismaRegistrationStatus.WAITLISTED,
          createdAt: new Date(baseTime.getTime() + 3_000),
        },
        {
          eventId: event.id,
          userId: student3Id,
          status: PrismaRegistrationStatus.WAITLISTED,
          createdAt: new Date(baseTime.getTime() + 4_000),
        },
      ],
    });

    // Verify per-user overlay isolation when cache is warmed by Student 1 (CONFIRMED)
    const listAsStd1 = await request(app.getHttpServer())
      .get('/api/events')
      .query({ search: searchToken })
      .set('Authorization', `Bearer ${student1Token}`)
      .expect(200);
    expect(listAsStd1.body.items[0]).toMatchObject({
      id: event.id,
      confirmedCount: 2,
      remainingCapacity: 0,
      myRegistration: {
        status: RegistrationStatus.CONFIRMED,
        waitlistPosition: null,
      },
    });

    const listAsAnon = await request(app.getHttpServer())
      .get('/api/events')
      .query({ search: searchToken })
      .expect(200);
    expect(listAsAnon.body.items[0].myRegistration).toBeNull();

    const listAsStd2 = await request(app.getHttpServer())
      .get('/api/events')
      .query({ search: searchToken })
      .set('Authorization', `Bearer ${student2Token}`)
      .expect(200);
    expect(listAsStd2.body.items[0].myRegistration).toMatchObject({
      status: RegistrationStatus.WAITLISTED,
      waitlistPosition: 1,
    });

    // R6: reducing capacity below confirmedCount (2) fails with 409 CAPACITY_BELOW_CONFIRMED
    const reduceRes = await request(app.getHttpServer())
      .patch(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${organizerAToken}`)
      .send({ capacity: 1 })
      .expect(409);
    expect(reduceRes.body.error).toMatchObject({
      code: ErrorCode.CAPACITY_BELOW_CONFIRMED,
      details: {
        confirmedCount: 2,
        requestedCapacity: 1,
      },
    });

    // R6: increasing capacity from 2 to 3 promotes earliest waitlisted student (#1: student2) FIFO
    await request(app.getHttpServer())
      .patch(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${organizerAToken}`)
      .send({ capacity: 3 })
      .expect(200);

    const regsAfterPromote = await prisma.registration.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: 'asc' },
      select: { userId: true, status: true, promotedAt: true },
    });

    const std2Reg = regsAfterPromote.find((r) => r.userId === student2Id);
    const std3Reg = regsAfterPromote.find((r) => r.userId === student3Id);
    expect(std2Reg?.status).toBe(PrismaRegistrationStatus.CONFIRMED);
    expect(std2Reg?.promotedAt).not.toBeNull();
    expect(std3Reg?.status).toBe(PrismaRegistrationStatus.WAITLISTED);

    const detailForStd2 = await request(app.getHttpServer())
      .get(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${student2Token}`)
      .expect(200);
    expect(detailForStd2.body).toMatchObject({
      capacity: 3,
      confirmedCount: 3,
      remainingCapacity: 0,
      myRegistration: {
        status: RegistrationStatus.CONFIRMED,
        waitlistPosition: null,
      },
    });
  });

  it('prevents N+1 SQL queries when listing 20 events (<= 3 SQL queries) and supports Idempotency-Key on POST /api/events', async () => {
    const batchTag = `N1BATCH-${runSuffix.slice(0, 8)}`;
    const baseStart = Date.now() + 120 * 60 * 60 * 1000;

    // Seed 20 upcoming events + registrations
    const batchEvents = await Promise.all(
      Array.from({ length: 20 }, (_, index) => {
        const startsAt = new Date(baseStart + (index + 1) * 3_600_000);
        const endsAt = new Date(startsAt.getTime() + 1_800_000);
        return prisma.event.create({
          data: {
            organizerId: organizerAId,
            title: `${batchTag} رویداد شماره ${index + 1}`,
            description: 'رویداد تستی برای بررسی عدم وجود مشکل کوئری N+1 در لیست رویدادها',
            category: PrismaEventCategory.COMPETITION,
            startsAt,
            endsAt,
            location: 'سالن اصلی',
            capacity: 10,
            status: PrismaEventStatus.PUBLISHED,
          },
          select: { id: true },
        });
      }),
    );
    createdEventIds.push(...batchEvents.map((item) => item.id));

    await prisma.registration.createMany({
      data: batchEvents.flatMap((ev, idx) => [
        {
          eventId: ev.id,
          userId: student1Id,
          status:
            idx % 2 === 0
              ? PrismaRegistrationStatus.CONFIRMED
              : PrismaRegistrationStatus.WAITLISTED,
        },
        {
          eventId: ev.id,
          userId: student2Id,
          status: PrismaRegistrationStatus.CONFIRMED,
        },
      ]),
    });

    // Clear public cache to force a cold DB read
    await redis.incr(PUBLIC_EVENTS_VERSION_KEY);
    const poolQuerySpy = vi.spyOn(Pool.prototype, 'query');

    try {
      // Cold anonymous catalog read: constant <= 3 SQL queries for 20 events (zero N+1)
      const anonRes = await request(app.getHttpServer())
        .get('/api/events')
        .query({ search: batchTag.toLowerCase(), category: EventCategory.COMPETITION, limit: 20 })
        .expect(200);

      expect(anonRes.body.items).toHaveLength(20);
      expect(anonRes.body.meta.total).toBe(20);
      expect(poolQuerySpy.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(poolQuerySpy.mock.calls.length).toBeLessThanOrEqual(3);

      // Warm cache authenticated read: only 1 SQL query for user registration overlay
      poolQuerySpy.mockClear();
      const authWarmRes = await request(app.getHttpServer())
        .get('/api/events')
        .query({ search: batchTag.toLowerCase(), category: EventCategory.COMPETITION, limit: 20 })
        .set('Authorization', `Bearer ${student1Token}`)
        .expect(200);

      expect(authWarmRes.body.items).toHaveLength(20);
      expect(authWarmRes.body.items[0].myRegistration).not.toBeNull();
      expect(poolQuerySpy.mock.calls.length).toBe(1);

      const page2Res = await request(app.getHttpServer())
        .get('/api/events')
        .query({ search: batchTag, category: EventCategory.COMPETITION, page: 2, limit: 5 })
        .expect(200);
      expect(page2Res.body.items).toHaveLength(5);
      expect(page2Res.body.meta).toEqual({
        total: 20,
        page: 2,
        limit: 5,
        totalPages: 4,
      });

      poolQuerySpy.mockClear();
      const mineRes = await request(app.getHttpServer())
        .get('/api/events/mine')
        .set('Authorization', `Bearer ${organizerAToken}`)
        .expect(200);
      expect(mineRes.body.items.length).toBeGreaterThanOrEqual(20);
      expect(poolQuerySpy.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(poolQuerySpy.mock.calls.length).toBeLessThanOrEqual(2);
    } finally {
      poolQuerySpy.mockRestore();
    }

    // Idempotency on POST /api/events
    const idempKey = randomUUID();
    createdIdempKeys.push(idempKey);
    const startsAt = new Date(Date.now() + 200 * 60 * 60 * 1000).toISOString();
    const endsAt = new Date(Date.now() + 202 * 60 * 60 * 1000).toISOString();
    const idempBody = {
      title: `رویداد یکتا ${runSuffix.slice(0, 6)}`,
      description: 'تست کلید یکتایی در ایجاد رویداد برای جلوگیری از ثبت تکراری.',
      category: EventCategory.OTHER,
      startsAt,
      endsAt,
      location: 'تالار شهید بهشتی',
      capacity: 12,
    };

    const firstCreate = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerAToken}`)
      .set('Idempotency-Key', idempKey)
      .send(idempBody)
      .expect(201);
    createdEventIds.push(firstCreate.body.id as string);

    const replayCreate = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerAToken}`)
      .set('Idempotency-Key', idempKey)
      .send(idempBody)
      .expect(201);
    expect(replayCreate.headers['idempotent-replayed']).toBe('true');
    expect(replayCreate.body).toEqual(firstCreate.body);

    const mismatchCreate = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerAToken}`)
      .set('Idempotency-Key', idempKey)
      .send({ ...idempBody, capacity: 99 })
      .expect(422);
    expect(mismatchCreate.body.error.code).toBe(ErrorCode.IDEMPOTENCY_PAYLOAD_MISMATCH);
  });
});
