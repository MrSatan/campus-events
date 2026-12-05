import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedDatabase } from './seed-data.js';
import { AppModule } from '../../app.module.js';
import { configureApp } from '../../common/bootstrap/configure-app.js';
import {
  EventCategory,
  EventStatus,
  Prisma,
  RegistrationStatus,
  Role,
} from '../../generated/prisma/client.js';
import { TRANSACTION_MANAGER } from './prisma.constants.js';
import { PrismaService } from './prisma.service.js';
import type { ITransactionManager } from './transaction.interface.js';
import { REDIS_SERVICE } from '../redis/redis.constants.js';
import type { IRedisService } from '../redis/redis.interface.js';

describe('Database & Redis Integration (Phase 2)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let txManager: ITransactionManager;
  let redis: IRedisService;

  const createdUserIds: string[] = [];
  const createdEventIds: string[] = [];
  const createdRedisKeys: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    txManager = app.get<ITransactionManager>(TRANSACTION_MANAGER);
    redis = app.get<IRedisService>(REDIS_SERVICE);
  });

  afterAll(async () => {
    if (createdEventIds.length > 0) {
      await prisma.event.deleteMany({ where: { id: { in: createdEventIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (createdRedisKeys.length > 0) {
      await redis.del(...createdRedisKeys);
    }
    await app.close();
  });

  it('GET /api/health verifies live PostgreSQL and Redis connectivity', async () => {
    const response = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(response.body).toMatchObject({
      status: 'ok',
      db: 'up',
      redis: 'up',
    });
  });

  it('R4 partial unique index blocks second active registration and allows re-registration after CANCELLED', async () => {
    const suffix = randomUUID();
    const organizer = await prisma.user.create({
      data: {
        email: `org-${suffix}@test.local`,
        fullName: 'برگزارکننده تست',
        passwordHash: 'hash',
        role: Role.ORGANIZER,
      },
    });
    const student = await prisma.user.create({
      data: {
        email: `std-${suffix}@test.local`,
        fullName: 'دانشجوی تست',
        passwordHash: 'hash',
        role: Role.STUDENT,
      },
    });
    createdUserIds.push(organizer.id, student.id);

    const startsAt = new Date(Date.now() + 86_400_000);
    const endsAt = new Date(startsAt.getTime() + 7_200_000);
    const event = await prisma.event.create({
      data: {
        organizerId: organizer.id,
        title: `رویداد تست R4 - ${suffix}`,
        description: 'توضیحات آزمایشی برای بررسی ایندکس یکتای جزئی R4',
        category: EventCategory.WORKSHOP,
        startsAt,
        endsAt,
        location: 'سالن ۱',
        capacity: 10,
        status: EventStatus.PUBLISHED,
      },
    });
    createdEventIds.push(event.id);

    const first = await prisma.registration.create({
      data: {
        eventId: event.id,
        userId: student.id,
        status: RegistrationStatus.CONFIRMED,
      },
    });

    let duplicateError: unknown;
    try {
      await prisma.registration.create({
        data: {
          eventId: event.id,
          userId: student.id,
          status: RegistrationStatus.WAITLISTED,
        },
      });
    } catch (error) {
      duplicateError = error;
    }

    expect(duplicateError).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect((duplicateError as Prisma.PrismaClientKnownRequestError).code).toBe('P2002');

    await prisma.registration.update({
      where: { id: first.id },
      data: { status: RegistrationStatus.CANCELLED, cancelledAt: new Date() },
    });

    const reregistered = await prisma.registration.create({
      data: {
        eventId: event.id,
        userId: student.id,
        status: RegistrationStatus.CONFIRMED,
      },
    });
    expect(reregistered.status).toBe(RegistrationStatus.CONFIRMED);
  });

  it('enforces event SQL check constraints and FOR UPDATE row locking', async () => {
    const suffix = randomUUID();
    const organizer = await prisma.user.create({
      data: {
        email: `chk-${suffix}@test.local`,
        fullName: 'برگزارکننده تست قیدها',
        passwordHash: 'hash',
        role: Role.ORGANIZER,
      },
    });
    createdUserIds.push(organizer.id);

    const startsAt = new Date(Date.now() + 86_400_000);
    const endsAt = new Date(startsAt.getTime() + 3_600_000);

    await expect(
      prisma.event.create({
        data: {
          organizerId: organizer.id,
          title: 'رویداد ظرفیت صفر',
          description: 'تست قید ظرفیت مثبت در پایگاه داده',
          category: EventCategory.OTHER,
          startsAt,
          endsAt,
          location: 'اتاق ۱۰۱',
          capacity: 0,
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.event.create({
        data: {
          organizerId: organizer.id,
          title: 'رویداد زمان نامعتبر',
          description: 'تست قید ترتیب زمان شروع و پایان در پایگاه داده',
          category: EventCategory.OTHER,
          startsAt: endsAt,
          endsAt: startsAt,
          location: 'اتاق ۱۰۲',
          capacity: 5,
        },
      }),
    ).rejects.toThrow();

    const validEvent = await prisma.event.create({
      data: {
        organizerId: organizer.id,
        title: `رویداد قفل ردیف - ${suffix}`,
        description: 'تست قفل سطح سطر FOR UPDATE در تراکنش Prisma 7',
        category: EventCategory.SEMINAR,
        startsAt,
        endsAt,
        location: 'تالار ۲',
        capacity: 5,
      },
    });
    createdEventIds.push(validEvent.id);

    const lockedExisting = await txManager.runInTransaction((tx) =>
      txManager.lockEventRow(tx, validEvent.id),
    );
    const lockedMissing = await txManager.runInTransaction((tx) =>
      txManager.lockEventRow(tx, randomUUID()),
    );

    expect(lockedExisting).toBe(true);
    expect(lockedMissing).toBe(false);
  });

  it('supports atomic Redis operations (set, get, setNxEx, incr, del)', async () => {
    const key = `test:phase2:${randomUUID()}`;
    const counterKey = `test:phase2:cnt:${randomUUID()}`;
    createdRedisKeys.push(key, counterKey);

    await expect(redis.ping()).resolves.toBe('PONG');
    await expect(redis.set(key, 'value-1', 60)).resolves.toBe('OK');
    await expect(redis.get(key)).resolves.toBe('value-1');

    const lockKey = `test:phase2:lock:${randomUUID()}`;
    createdRedisKeys.push(lockKey);
    await expect(redis.setNxEx(lockKey, 'in-flight', 30)).resolves.toBe(true);
    await expect(redis.setNxEx(lockKey, 'in-flight', 30)).resolves.toBe(false);

    await expect(redis.incr(counterKey)).resolves.toBe(1);
    await expect(redis.incr(counterKey)).resolves.toBe(2);
    await expect(redis.del(key, counterKey, lockKey)).resolves.toBe(3);
  });

  it('seeds demo data idempotently across repeated executions', async () => {
    const firstRun = await seedDatabase(prisma);
    const secondRun = await seedDatabase(prisma);

    expect(firstRun).toEqual({ users: 6, events: 6, registrations: 8 });
    expect(secondRun).toEqual({ users: 6, events: 6, registrations: 8 });

    const demoUsersCount = await prisma.user.count({
      where: { email: { endsWith: '@campus.local' } },
    });
    const demoEventsCount = await prisma.event.count({
      where: { organizer: { email: { endsWith: '@campus.local' } } },
    });

    expect(demoUsersCount).toBe(6);
    expect(demoEventsCount).toBe(6);
  });
});
