import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ErrorCode, EventStatus, RegistrationStatus } from '@campus-events/shared';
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
import { TokenService } from '../auth/token.service.js';
import { PUBLIC_EVENTS_VERSION_KEY } from '../events/events-cache.service.js';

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

describe('Registrations Engine, Business Rules R1-R5, R7 & Concurrency (Phase 5)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  let passwordService: PasswordService;
  let tokenService: TokenService;

  const runSuffix = randomUUID();
  const createdUserIds: string[] = [];
  const createdEventIds: string[] = [];
  const createdIdempKeys: string[] = [];

  let organizerAId: string;
  let organizerAToken: string;
  let organizerBToken: string;
  let adminToken: string;

  const students: Array<{ id: string; email: string; fullName: string; token: string }> = [];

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
    tokenService = app.get(TokenService);

    await clearRedisKeysByPrefix(redis, 'throttle:*');
    await clearRedisKeysByPrefix(redis, 'events:public:*');

    const passwordHash = await passwordService.hashPassword('RegPass@1234');

    const [orgA, orgB, admin] = await Promise.all([
      prisma.user.create({
        data: {
          email: `reg-org-a-${runSuffix}@test.local`,
          fullName: 'دکتر برگزارکننده الف',
          passwordHash,
          role: PrismaRole.ORGANIZER,
        },
      }),
      prisma.user.create({
        data: {
          email: `reg-org-b-${runSuffix}@test.local`,
          fullName: 'مهندس برگزارکننده ب',
          passwordHash,
          role: PrismaRole.ORGANIZER,
        },
      }),
      prisma.user.create({
        data: {
          email: `reg-admin-${runSuffix}@test.local`,
          fullName: 'مدیر سامانه تست',
          passwordHash,
          role: PrismaRole.ADMIN,
        },
      }),
    ]);

    const studentUsers = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        prisma.user.create({
          data: {
            email: `reg-std-${index + 1}-${runSuffix}@test.local`,
            fullName: `دانشجو شماره ${index + 1}`,
            passwordHash,
            role: PrismaRole.STUDENT,
          },
        }),
      ),
    );

    createdUserIds.push(orgA.id, orgB.id, admin.id, ...studentUsers.map((u) => u.id));
    organizerAId = orgA.id;

    const [orgATokens, orgBTokens, adminTokens, ...studentTokens] = await Promise.all([
      tokenService.issueTokenPair(orgA),
      tokenService.issueTokenPair(orgB),
      tokenService.issueTokenPair(admin),
      ...studentUsers.map((student) => tokenService.issueTokenPair(student)),
    ]);

    organizerAToken = orgATokens.accessToken;
    organizerBToken = orgBTokens.accessToken;
    adminToken = adminTokens.accessToken;

    for (let i = 0; i < studentUsers.length; i += 1) {
      const user = studentUsers[i];
      const issued = studentTokens[i];
      if (!user || !issued) {
        throw new Error('Missing seeded student user or token.');
      }
      students.push({
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        token: issued.accessToken,
      });
    }
  });

  afterAll(async () => {
    await clearRedisKeysByPrefix(redis, 'throttle:*');
    await clearRedisKeysByPrefix(redis, 'events:public:*');
    await clearRedisKeysByPrefix(redis, 'auth:rt:*');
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

  it('enforces RBAC, ownership on /participants, R1-R4 FIFO waitlist + promotion, and re-registration after cancellation', async () => {
    const startsAt = new Date(Date.now() + 48 * 3_600_000);
    const endsAt = new Date(startsAt.getTime() + 2 * 3_600_000);
    const searchToken = `R1234-${runSuffix.slice(0, 8)}`;

    const event = await prisma.event.create({
      data: {
        organizerId: organizerAId,
        title: `کارگاه هم‌زمانی ${searchToken}`,
        description: 'تست قواعد R1 تا R4، لیست انتظار FIFO، ارتقای خودکار و دسترسی برگزارکننده.',
        category: PrismaEventCategory.WORKSHOP,
        startsAt,
        endsAt,
        location: 'تالار خوارزمی',
        capacity: 2,
        status: PrismaEventStatus.PUBLISHED,
      },
      select: { id: true },
    });
    createdEventIds.push(event.id);

    const s0 = students[0]!;
    const s1 = students[1]!;
    const s2 = students[2]!;
    const s3 = students[3]!;
    const s4 = students[4]!;
    const s5 = students[5]!;

    // Auth & RBAC enforcement
    await request(app.getHttpServer()).post(`/api/events/${event.id}/registrations`).expect(401);
    await request(app.getHttpServer())
      .delete(`/api/events/${event.id}/registrations/me`)
      .expect(401);
    await request(app.getHttpServer()).get('/api/registrations/me').expect(401);
    await request(app.getHttpServer()).get(`/api/events/${event.id}/participants`).expect(401);

    await request(app.getHttpServer())
      .post(`/api/events/${event.id}/registrations`)
      .set('Authorization', `Bearer ${organizerAToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/events/${event.id}/registrations`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/registrations/me')
      .set('Authorization', `Bearer ${organizerAToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/events/${event.id}/participants`)
      .set('Authorization', `Bearer ${s0.token}`)
      .expect(403);

    const orgBParticipants = await request(app.getHttpServer())
      .get(`/api/events/${event.id}/participants`)
      .set('Authorization', `Bearer ${organizerBToken}`)
      .expect(403);
    expect(orgBParticipants.body.error.code).toBe(ErrorCode.NOT_EVENT_OWNER);

    // Warm public catalog cache before registering to verify cache invalidation on write
    const catalogBefore = await request(app.getHttpServer())
      .get('/api/events')
      .query({ search: searchToken })
      .expect(200);
    expect(catalogBefore.body.items[0].remainingCapacity).toBe(2);

    // R1: first 2 students confirmed
    const reg0 = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/registrations`)
      .set('Authorization', `Bearer ${s0.token}`)
      .expect(201);
    expect(reg0.body).toMatchObject({
      eventId: event.id,
      status: RegistrationStatus.CONFIRMED,
      waitlistPosition: null,
    });

    const reg1 = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/registrations`)
      .set('Authorization', `Bearer ${s1.token}`)
      .expect(201);
    expect(reg1.body.status).toBe(RegistrationStatus.CONFIRMED);

    // Catalog cache immediately invalidated after confirmed registrations
    const catalogFull = await request(app.getHttpServer())
      .get('/api/events')
      .query({ search: searchToken })
      .expect(200);
    expect(catalogFull.body.items[0]).toMatchObject({
      confirmedCount: 2,
      remainingCapacity: 0,
    });

    // R2: next 3 students waitlisted with deterministic FIFO #1, #2, #3
    const reg2 = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/registrations`)
      .set('Authorization', `Bearer ${s2.token}`)
      .expect(201);
    expect(reg2.body).toMatchObject({ status: RegistrationStatus.WAITLISTED, waitlistPosition: 1 });

    const reg3 = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/registrations`)
      .set('Authorization', `Bearer ${s3.token}`)
      .expect(201);
    expect(reg3.body).toMatchObject({ status: RegistrationStatus.WAITLISTED, waitlistPosition: 2 });

    const reg4 = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/registrations`)
      .set('Authorization', `Bearer ${s4.token}`)
      .expect(201);
    expect(reg4.body).toMatchObject({ status: RegistrationStatus.WAITLISTED, waitlistPosition: 3 });

    // R4: duplicate by confirmed or waitlisted student returns 409 ALREADY_REGISTERED
    const dupConfirmed = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/registrations`)
      .set('Authorization', `Bearer ${s0.token}`)
      .expect(409);
    expect(dupConfirmed.body.error.code).toBe(ErrorCode.ALREADY_REGISTERED);

    const dupWaitlisted = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/registrations`)
      .set('Authorization', `Bearer ${s2.token}`)
      .expect(409);
    expect(dupWaitlisted.body.error.code).toBe(ErrorCode.ALREADY_REGISTERED);

    // R4 simultaneous double-click without Idempotency-Key yields 1 success (201) + 1 conflict (409)
    const doubleClick = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/events/${event.id}/registrations`)
        .set('Authorization', `Bearer ${s5.token}`),
      request(app.getHttpServer())
        .post(`/api/events/${event.id}/registrations`)
        .set('Authorization', `Bearer ${s5.token}`),
    ]);
    const doubleStatuses = doubleClick.map((r) => r.status).toSorted((a, b) => a - b);
    expect(doubleStatuses).toEqual([201, 409]);
    const doubleConflict = doubleClick.find((r) => r.status === 409);
    expect(doubleConflict?.body.error.code).toBe(ErrorCode.ALREADY_REGISTERED);

    // Organizer participants list shows 2 confirmed and 4 FIFO waitlisted (#1..#4)
    const participantsBefore = await request(app.getHttpServer())
      .get(`/api/events/${event.id}/participants`)
      .set('Authorization', `Bearer ${organizerAToken}`)
      .expect(200);
    expect(participantsBefore.body.confirmed).toHaveLength(2);
    expect(participantsBefore.body.waitlisted.map((p: { userId: string }) => p.userId)).toEqual([
      s2.id,
      s3.id,
      s4.id,
      s5.id,
    ]);
    expect(
      participantsBefore.body.waitlisted.map(
        (p: { waitlistPosition: number }) => p.waitlistPosition,
      ),
    ).toEqual([1, 2, 3, 4]);

    // R3 negative case: cancelling a WAITLISTED student (s3, #2) does NOT promote anyone
    const cancelWaitlisted = await request(app.getHttpServer())
      .delete(`/api/events/${event.id}/registrations/me`)
      .set('Authorization', `Bearer ${s3.token}`)
      .expect(200);
    expect(cancelWaitlisted.body.status).toBe(RegistrationStatus.CANCELLED);

    const participantsAfterWaitlistCancel = await request(app.getHttpServer())
      .get(`/api/events/${event.id}/participants`)
      .set('Authorization', `Bearer ${organizerAToken}`)
      .expect(200);
    expect(participantsAfterWaitlistCancel.body.confirmed).toHaveLength(2);
    expect(
      participantsAfterWaitlistCancel.body.waitlisted.map(
        (p: { userId: string; waitlistPosition: number }) => ({
          userId: p.userId,
          pos: p.waitlistPosition,
        }),
      ),
    ).toEqual([
      { userId: s2.id, pos: 1 },
      { userId: s4.id, pos: 2 },
      { userId: s5.id, pos: 3 },
    ]);

    // R3 positive case: cancelling a CONFIRMED student (s0) promotes waitlist #1 (s2) and shifts s4 -> #1
    await request(app.getHttpServer())
      .delete(`/api/events/${event.id}/registrations/me`)
      .set('Authorization', `Bearer ${s0.token}`)
      .expect(200);

    // Repeating cancel without idempotency returns 404 REGISTRATION_NOT_FOUND
    const cancelAgain = await request(app.getHttpServer())
      .delete(`/api/events/${event.id}/registrations/me`)
      .set('Authorization', `Bearer ${s0.token}`)
      .expect(404);
    expect(cancelAgain.body.error.code).toBe(ErrorCode.REGISTRATION_NOT_FOUND);

    const participantsAfterPromote = await request(app.getHttpServer())
      .get(`/api/events/${event.id}/participants`)
      .set('Authorization', `Bearer ${organizerAToken}`)
      .expect(200);
    expect(
      participantsAfterPromote.body.confirmed.map((p: { userId: string }) => p.userId),
    ).toEqual([s1.id, s2.id]);
    const promotedRow = participantsAfterPromote.body.confirmed.find(
      (p: { userId: string }) => p.userId === s2.id,
    );
    expect(promotedRow.promotedAt).not.toBeNull();
    expect(
      participantsAfterPromote.body.waitlisted.map(
        (p: { userId: string; waitlistPosition: number }) => ({
          userId: p.userId,
          pos: p.waitlistPosition,
        }),
      ),
    ).toEqual([
      { userId: s4.id, pos: 1 },
      { userId: s5.id, pos: 2 },
    ]);

    // Verify GET /api/registrations/me reflects s2's promotion and s4's shifted position #1
    const [s2MyEvents, s4MyEvents] = await Promise.all([
      request(app.getHttpServer())
        .get('/api/registrations/me')
        .set('Authorization', `Bearer ${s2.token}`)
        .expect(200),
      request(app.getHttpServer())
        .get('/api/registrations/me')
        .set('Authorization', `Bearer ${s4.token}`)
        .expect(200),
    ]);
    expect(s2MyEvents.body.items[0]).toMatchObject({
      eventId: event.id,
      status: RegistrationStatus.CONFIRMED,
      waitlistPosition: null,
    });
    expect(s2MyEvents.body.items[0].promotedAt).not.toBeNull();
    expect(s4MyEvents.body.items[0]).toMatchObject({
      eventId: event.id,
      status: RegistrationStatus.WAITLISTED,
      waitlistPosition: 1,
    });

    // Previously cancelled student (s0) can re-register before startsAt and enters waitlist #3
    const reregister = await request(app.getHttpServer())
      .post(`/api/events/${event.id}/registrations`)
      .set('Authorization', `Bearer ${s0.token}`)
      .expect(201);
    expect(reregister.body).toMatchObject({
      status: RegistrationStatus.WAITLISTED,
      waitlistPosition: 3,
    });
  });

  it('R1 concurrency stress test: 20 simultaneous student registrations on capacity=5 yields exactly 5 CONFIRMED and 15 WAITLISTED', async () => {
    const startsAt = new Date(Date.now() + 72 * 3_600_000);
    const endsAt = new Date(startsAt.getTime() + 2 * 3_600_000);

    const event = await prisma.event.create({
      data: {
        organizerId: organizerAId,
        title: `تست هم‌زمانی ۲۰ دانشجو ${runSuffix.slice(0, 8)}`,
        description: 'تست قفل سطری PostgreSQL FOR UPDATE تحت ۲۰ درخواست هم‌زمان.',
        category: PrismaEventCategory.SEMINAR,
        startsAt,
        endsAt,
        location: 'آمفی‌تئاتر مرکزی',
        capacity: 5,
        status: PrismaEventStatus.PUBLISHED,
      },
      select: { id: true },
    });
    createdEventIds.push(event.id);

    const responses = await Promise.all(
      students.map((student) =>
        request(app.getHttpServer())
          .post(`/api/events/${event.id}/registrations`)
          .set('Authorization', `Bearer ${student.token}`),
      ),
    );

    expect(responses.every((res) => res.status === 201)).toBe(true);

    const confirmedResponses = responses.filter(
      (res) => res.body.status === RegistrationStatus.CONFIRMED,
    );
    const waitlistedResponses = responses.filter(
      (res) => res.body.status === RegistrationStatus.WAITLISTED,
    );

    expect(confirmedResponses).toHaveLength(5);
    expect(waitlistedResponses).toHaveLength(15);

    const returnedPositions = waitlistedResponses
      .map((res) => res.body.waitlistPosition as number)
      .toSorted((a, b) => a - b);
    expect(returnedPositions).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));

    const [confirmedDbCount, waitlistedDbCount] = await Promise.all([
      prisma.registration.count({
        where: { eventId: event.id, status: PrismaRegistrationStatus.CONFIRMED },
      }),
      prisma.registration.count({
        where: { eventId: event.id, status: PrismaRegistrationStatus.WAITLISTED },
      }),
    ]);

    expect(confirmedDbCount).toBe(5);
    expect(waitlistedDbCount).toBe(15);
  });

  it('enforces R5 started events, R7 cancelled event visibility/rejection, and Idempotency-Key replay on register & cancel', async () => {
    const s6 = students[6]!;
    const s7 = students[7]!;

    // Past event (R5)
    const pastEvent = await prisma.event.create({
      data: {
        organizerId: organizerAId,
        title: `رویداد گذشته R5 ${runSuffix.slice(0, 6)}`,
        description: 'تست جلوگیری از ثبت‌نام و لغو پس از شروع رویداد.',
        category: PrismaEventCategory.WORKSHOP,
        startsAt: new Date(Date.now() - 2 * 3_600_000),
        endsAt: new Date(Date.now() - 1 * 3_600_000),
        location: 'کلاس ۲۰۱',
        capacity: 10,
        status: PrismaEventStatus.PUBLISHED,
      },
      select: { id: true },
    });
    createdEventIds.push(pastEvent.id);

    await prisma.registration.create({
      data: {
        eventId: pastEvent.id,
        userId: s7.id,
        status: PrismaRegistrationStatus.CONFIRMED,
      },
    });

    const pastRegister = await request(app.getHttpServer())
      .post(`/api/events/${pastEvent.id}/registrations`)
      .set('Authorization', `Bearer ${s6.token}`)
      .expect(409);
    expect(pastRegister.body.error.code).toBe(ErrorCode.EVENT_ALREADY_STARTED);

    const pastCancel = await request(app.getHttpServer())
      .delete(`/api/events/${pastEvent.id}/registrations/me`)
      .set('Authorization', `Bearer ${s7.token}`)
      .expect(409);
    expect(pastCancel.body.error.code).toBe(ErrorCode.EVENT_ALREADY_STARTED);

    // Upcoming event -> register with Idempotency-Key -> replay -> organizer cancels (R7)
    const upcomingEvent = await prisma.event.create({
      data: {
        organizerId: organizerAId,
        title: `رویداد R7 و ایدمپوتنسی ${runSuffix.slice(0, 6)}`,
        description: 'تست کلید یکتایی و وضعیت رویداد لغوشده در فهرست رویدادهای من.',
        category: PrismaEventCategory.COMPETITION,
        startsAt: new Date(Date.now() + 96 * 3_600_000),
        endsAt: new Date(Date.now() + 98 * 3_600_000),
        location: 'سالن همایش',
        capacity: 10,
        status: PrismaEventStatus.PUBLISHED,
      },
      select: { id: true },
    });
    createdEventIds.push(upcomingEvent.id);

    const regIdempKey = randomUUID();
    createdIdempKeys.push(regIdempKey);

    const firstReg = await request(app.getHttpServer())
      .post(`/api/events/${upcomingEvent.id}/registrations`)
      .set('Authorization', `Bearer ${s6.token}`)
      .set('Idempotency-Key', regIdempKey)
      .expect(201);

    const replayReg = await request(app.getHttpServer())
      .post(`/api/events/${upcomingEvent.id}/registrations`)
      .set('Authorization', `Bearer ${s6.token}`)
      .set('Idempotency-Key', regIdempKey)
      .expect(201);
    expect(replayReg.headers['idempotent-replayed']).toBe('true');
    expect(replayReg.body).toEqual(firstReg.body);

    const mismatchReg = await request(app.getHttpServer())
      .post(`/api/events/${pastEvent.id}/registrations`)
      .set('Authorization', `Bearer ${s6.token}`)
      .set('Idempotency-Key', regIdempKey)
      .expect(422);
    expect(mismatchReg.body.error.code).toBe(ErrorCode.IDEMPOTENCY_PAYLOAD_MISMATCH);

    // Cancel registration with Idempotency-Key and verify replay without 404 false error
    const cancelIdempKey = randomUUID();
    createdIdempKeys.push(cancelIdempKey);

    const firstCancel = await request(app.getHttpServer())
      .delete(`/api/events/${upcomingEvent.id}/registrations/me`)
      .set('Authorization', `Bearer ${s6.token}`)
      .set('Idempotency-Key', cancelIdempKey)
      .expect(200);
    expect(firstCancel.body.status).toBe(RegistrationStatus.CANCELLED);

    const replayCancel = await request(app.getHttpServer())
      .delete(`/api/events/${upcomingEvent.id}/registrations/me`)
      .set('Authorization', `Bearer ${s6.token}`)
      .set('Idempotency-Key', cancelIdempKey)
      .expect(200);
    expect(replayCancel.headers['idempotent-replayed']).toBe('true');
    expect(replayCancel.body).toEqual(firstCancel.body);

    // s7 registers, then organizer cancels event -> R7
    await request(app.getHttpServer())
      .post(`/api/events/${upcomingEvent.id}/registrations`)
      .set('Authorization', `Bearer ${s7.token}`)
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/events/${upcomingEvent.id}/cancel`)
      .set('Authorization', `Bearer ${organizerAToken}`)
      .expect(200);

    // R7: cancelled event remains in registered student's GET /api/registrations/me with status CANCELLED
    const myEventsRes = await request(app.getHttpServer())
      .get('/api/registrations/me')
      .set('Authorization', `Bearer ${s7.token}`)
      .expect(200);

    const cancelledEntry = (myEventsRes.body.items as Array<Record<string, unknown>>).find(
      (item) => item['eventId'] === upcomingEvent.id,
    );
    expect(cancelledEntry).toMatchObject({
      eventId: upcomingEvent.id,
      status: RegistrationStatus.CONFIRMED,
      event: {
        id: upcomingEvent.id,
        status: EventStatus.CANCELLED,
      },
    });

    // R7: registering or cancelling on cancelled event fails with 409 EVENT_CANCELLED
    const registerCancelled = await request(app.getHttpServer())
      .post(`/api/events/${upcomingEvent.id}/registrations`)
      .set('Authorization', `Bearer ${s6.token}`)
      .expect(409);
    expect(registerCancelled.body.error.code).toBe(ErrorCode.EVENT_CANCELLED);

    const cancelOnCancelledEvent = await request(app.getHttpServer())
      .delete(`/api/events/${upcomingEvent.id}/registrations/me`)
      .set('Authorization', `Bearer ${s7.token}`)
      .expect(409);
    expect(cancelOnCancelledEvent.body.error.code).toBe(ErrorCode.EVENT_CANCELLED);
  });

  it('prevents N+1 SQL queries on GET /api/registrations/me and GET /api/events/:id/participants (<= 2 queries)', async () => {
    const passwordHash = await passwordService.hashPassword('RegPass@1234');
    const [targetStudent, spacerStudent] = await Promise.all([
      prisma.user.create({
        data: {
          email: `reg-n1-target-${runSuffix}@test.local`,
          fullName: 'دانشجوی تست N+1',
          passwordHash,
          role: PrismaRole.STUDENT,
        },
      }),
      prisma.user.create({
        data: {
          email: `reg-n1-spacer-${runSuffix}@test.local`,
          fullName: 'دانشجوی جایگاه اول انتظار',
          passwordHash,
          role: PrismaRole.STUDENT,
        },
      }),
    ]);
    createdUserIds.push(targetStudent.id, spacerStudent.id);
    const targetTokens = await tokenService.issueTokenPair(targetStudent);
    const baseStart = Date.now() + 240 * 3_600_000;

    const batchEvents = await Promise.all(
      Array.from({ length: 15 }, (_, index) => {
        const startsAt = new Date(baseStart + (index + 1) * 3_600_000);
        const endsAt = new Date(startsAt.getTime() + 1_800_000);
        return prisma.event.create({
          data: {
            organizerId: organizerAId,
            title: `رویداد N+1 ثبت‌نام ${index + 1} ${runSuffix.slice(0, 6)}`,
            description: 'تست جلوگیری از N+1 در واکشی فهرست رویدادهای من برای ۱۵ رویداد.',
            category: PrismaEventCategory.SCIENTIFIC_VISIT,
            startsAt,
            endsAt,
            location: 'مرکز نوآوری',
            capacity: 1,
            status: index === 14 ? PrismaEventStatus.CANCELLED : PrismaEventStatus.PUBLISHED,
            cancelledAt: index === 14 ? new Date() : null,
          },
          select: { id: true },
        });
      }),
    );
    createdEventIds.push(...batchEvents.map((e) => e.id));

    // Seed waitlisted + confirmed registrations across all 15 events
    const seedTime = new Date(Date.now() - 120_000);
    await prisma.registration.createMany({
      data: batchEvents.flatMap((ev, index) => {
        const rows = [];
        if (index % 2 === 1) {
          rows.push({
            eventId: ev.id,
            userId: spacerStudent.id,
            status: PrismaRegistrationStatus.WAITLISTED,
            createdAt: new Date(seedTime.getTime() + index * 100),
          });
        }
        rows.push({
          eventId: ev.id,
          userId: targetStudent.id,
          status:
            index % 2 === 1
              ? PrismaRegistrationStatus.WAITLISTED
              : PrismaRegistrationStatus.CONFIRMED,
          createdAt: new Date(seedTime.getTime() + index * 100 + 50),
        });
        return rows;
      }),
    });

    await redis.incr(PUBLIC_EVENTS_VERSION_KEY);
    const poolQuerySpy = vi.spyOn(Pool.prototype, 'query');

    try {
      const myRes = await request(app.getHttpServer())
        .get('/api/registrations/me')
        .set('Authorization', `Bearer ${targetTokens.accessToken}`)
        .expect(200);

      expect(myRes.body.items).toHaveLength(15);
      expect(poolQuerySpy.mock.calls.length).toBeGreaterThanOrEqual(1);
      expect(poolQuerySpy.mock.calls.length).toBeLessThanOrEqual(2);

      const waitlistedItems = (myRes.body.items as Array<Record<string, unknown>>).filter(
        (item) => item['status'] === RegistrationStatus.WAITLISTED,
      );
      expect(waitlistedItems.length).toBe(7);
      expect(waitlistedItems.every((item) => item['waitlistPosition'] === 2)).toBe(true);
      expect(
        (myRes.body.items as Array<{ event: { status: string } }>).some(
          (item) => item.event.status === EventStatus.CANCELLED,
        ),
      ).toBe(true);

      poolQuerySpy.mockClear();
      const firstBatchEvent = batchEvents[1]!;
      const participantsRes = await request(app.getHttpServer())
        .get(`/api/events/${firstBatchEvent.id}/participants`)
        .set('Authorization', `Bearer ${organizerAToken}`)
        .expect(200);

      expect(participantsRes.body.waitlisted).toHaveLength(2);
      // 1 query for event ownership lookup + 1 query for participant roster = 2 queries total
      expect(poolQuerySpy.mock.calls.length).toBeLessThanOrEqual(2);
    } finally {
      poolQuerySpy.mockRestore();
    }
  });
});
