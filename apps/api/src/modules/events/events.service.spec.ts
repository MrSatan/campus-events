import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  ErrorCode,
  EventCategory,
  EventStatus,
  RegistrationStatus,
  Role,
} from '@campus-events/shared';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser } from '../../common/types/authenticated-user.type.js';
import type {
  ITransactionManager,
  TransactionContext,
} from '../../core/prisma/transaction.interface.js';
import type { IRedisService } from '../../core/redis/redis.interface.js';
import { EventsCacheService, PUBLIC_EVENTS_VERSION_KEY } from './events-cache.service.js';
import type {
  EventRecord,
  EventUserRegistrationState,
  IEventsRepository,
  PublicEventRecord,
} from './events.repository.interface.js';
import { EventsService } from './events.service.js';

function createMockRedis(): {
  redis: IRedisService;
  store: Map<string, string>;
} {
  const store = new Map<string, string>();
  const redis: IRedisService = {
    get: vi.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
    getDel: vi.fn((key: string) => {
      const value = store.get(key) ?? null;
      store.delete(key);
      return Promise.resolve(value);
    }),
    set: vi.fn((key: string, value: string) => {
      store.set(key, value);
      return Promise.resolve('OK' as const);
    }),
    setNxEx: vi.fn().mockResolvedValue(true),
    del: vi.fn((...keys: string[]) => {
      let deleted = 0;
      for (const key of keys) {
        if (store.delete(key)) {
          deleted += 1;
        }
      }
      return Promise.resolve(deleted);
    }),
    incr: vi.fn((key: string) => {
      const next = Number(store.get(key) ?? '0') + 1;
      store.set(key, String(next));
      return Promise.resolve(next);
    }),
    evalScript: vi.fn(),
    ping: vi.fn().mockResolvedValue('PONG'),
  };
  return { redis, store };
}

function createTxManager(rowExists = true): ITransactionManager {
  const tx = {} as TransactionContext;
  return {
    runInTransaction: vi.fn((fn) => fn(tx)),
    lockEventRow: vi.fn().mockResolvedValue(rowExists),
  };
}

function makeEventRecord(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: '00000000-0000-4000-8000-000000000111',
    organizerId: 'org-1',
    title: 'کارگاه مهندسی نرم‌افزار',
    description: 'آموزش طراحی ماژولار و اصول SOLID در NestJS',
    category: EventCategory.WORKSHOP,
    startsAt: new Date('2026-12-20T09:00:00.000Z'),
    endsAt: new Date('2026-12-20T12:00:00.000Z'),
    location: 'تالار خوارزمی',
    capacity: 10,
    status: EventStatus.PUBLISHED,
    cancelledAt: null,
    createdAt: new Date('2026-12-01T08:00:00.000Z'),
    updatedAt: new Date('2026-12-01T08:00:00.000Z'),
    ...overrides,
  };
}

function makeRepositoryMock(overrides: Partial<IEventsRepository> = {}): IEventsRepository {
  return {
    findById: vi.fn(),
    findPublicCatalog: vi.fn(),
    findByOrganizer: vi.fn(),
    findDetailById: vi.fn(),
    findUserRegistrationsForEvents: vi.fn().mockResolvedValue(new Map()),
    countConfirmedRegistrations: vi.fn().mockResolvedValue(0),
    promoteWaitlistedRegistrations: vi.fn().mockResolvedValue(0),
    create: vi.fn(),
    update: vi.fn(),
    markCancelled: vi.fn(),
    ...overrides,
  };
}

describe('EventsService & EventsCacheService', () => {
  it('creates an event and invalidates the public catalog cache version', async () => {
    const createdRecord = makeEventRecord();
    const repo = makeRepositoryMock({
      create: vi.fn().mockResolvedValue(createdRecord),
    });
    const { redis, store } = createMockRedis();
    const cache = new EventsCacheService(redis);
    const service = new EventsService(repo, createTxManager(), cache);

    const dto = await service.createEvent('org-1', {
      title: createdRecord.title,
      description: createdRecord.description,
      category: createdRecord.category,
      startsAt: createdRecord.startsAt.toISOString(),
      endsAt: createdRecord.endsAt.toISOString(),
      location: createdRecord.location,
      capacity: createdRecord.capacity,
    });

    expect(dto.id).toBe(createdRecord.id);
    expect(dto.status).toBe(EventStatus.PUBLISHED);
    expect(store.get(PUBLIC_EVENTS_VERSION_KEY)).toBe('1');
  });

  it('enforces ownership (403 NOT_EVENT_OWNER) and 404 on edit and cancel', async () => {
    const existing = makeEventRecord({ organizerId: 'org-owner' });
    const repo = makeRepositoryMock({
      findById: vi.fn().mockResolvedValue(existing),
    });
    const { redis } = createMockRedis();
    const service = new EventsService(repo, createTxManager(true), new EventsCacheService(redis));

    try {
      await service.updateEvent('org-other', existing.id, { title: 'عنوان جدید رویداد' });
      throw new Error('Expected updateEvent to throw ForbiddenException');
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: ErrorCode.NOT_EVENT_OWNER,
      });
    }

    try {
      await service.cancelEvent('org-other', existing.id);
      throw new Error('Expected cancelEvent to throw ForbiddenException');
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: ErrorCode.NOT_EVENT_OWNER,
      });
    }

    const missingService = new EventsService(
      repo,
      createTxManager(false),
      new EventsCacheService(redis),
    );
    await expect(
      missingService.updateEvent('org-owner', existing.id, { capacity: 15 }),
    ).rejects.toThrow(NotFoundException);
    await expect(missingService.getEventById(existing.id)).rejects.toThrow(NotFoundException);
  });

  it('enforces R6 capacity bounds, promotes FIFO waitlisted registrations on increase, and validates partial time edits', async () => {
    const existing = makeEventRecord({ organizerId: 'org-1', capacity: 5 });
    const updatedRecord = makeEventRecord({ organizerId: 'org-1', capacity: 8 });
    const repo = makeRepositoryMock({
      findById: vi.fn().mockResolvedValue(existing),
      countConfirmedRegistrations: vi.fn().mockResolvedValue(5),
      update: vi.fn().mockResolvedValue(updatedRecord),
      promoteWaitlistedRegistrations: vi.fn().mockResolvedValue(2),
    });
    const { redis, store } = createMockRedis();
    const service = new EventsService(repo, createTxManager(true), new EventsCacheService(redis));

    try {
      await service.updateEvent('org-1', existing.id, { capacity: 4 });
      throw new Error('Expected R6 capacity conflict');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: ErrorCode.CAPACITY_BELOW_CONFIRMED,
        details: { confirmedCount: 5, requestedCapacity: 4 },
      });
    }
    expect(repo.update).not.toHaveBeenCalled();

    await expect(
      service.updateEvent('org-1', existing.id, {
        endsAt: '2026-12-20T08:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);

    const updated = await service.updateEvent('org-1', existing.id, { capacity: 8 });
    expect(updated.capacity).toBe(8);
    expect(repo.promoteWaitlistedRegistrations).toHaveBeenCalledWith(
      existing.id,
      3,
      expect.any(Date),
      expect.anything(),
    );
    expect(store.get(PUBLIC_EVENTS_VERSION_KEY)).toBe('1');
  });

  it('enforces R7 on editing or double-cancelling a cancelled event', async () => {
    const cancelledEvent = makeEventRecord({
      organizerId: 'org-1',
      status: EventStatus.CANCELLED,
      cancelledAt: new Date('2026-12-05T10:00:00.000Z'),
    });
    const repo = makeRepositoryMock({
      findById: vi.fn().mockResolvedValue(cancelledEvent),
    });
    const { redis } = createMockRedis();
    const service = new EventsService(repo, createTxManager(true), new EventsCacheService(redis));

    try {
      await service.updateEvent('org-1', cancelledEvent.id, { title: 'ویرایش غیرمجاز' });
      throw new Error('Expected EVENT_CANCELLED');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: ErrorCode.EVENT_CANCELLED,
      });
    }

    try {
      await service.cancelEvent('org-1', cancelledEvent.id);
      throw new Error('Expected EVENT_ALREADY_CANCELLED');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: ErrorCode.EVENT_ALREADY_CANCELLED,
      });
    }
  });

  it('caches anonymous public catalog without leaking per-user myRegistration across callers', async () => {
    const publicRecord: PublicEventRecord = {
      ...makeEventRecord(),
      organizerName: 'دکتر علی رضایی',
      confirmedCount: 3,
    };
    const userStateMap = new Map<string, EventUserRegistrationState>([
      [
        publicRecord.id,
        {
          id: 'reg-1',
          status: RegistrationStatus.WAITLISTED,
          waitlistPosition: 2,
        },
      ],
    ]);
    const repo = makeRepositoryMock({
      findPublicCatalog: vi.fn().mockResolvedValue({
        items: [publicRecord],
        total: 1,
        page: 1,
        limit: 12,
      }),
      findUserRegistrationsForEvents: vi
        .fn()
        .mockResolvedValueOnce(userStateMap)
        .mockResolvedValueOnce(new Map()),
    });

    const { redis, store } = createMockRedis();
    const cache = new EventsCacheService(redis);
    const service = new EventsService(repo, createTxManager(), cache);

    const studentA: AuthenticatedUser = {
      id: 'student-a',
      email: 'a@campus.local',
      role: Role.STUDENT,
      jti: 'jti-a',
      exp: 9999999999,
    };
    const studentB: AuthenticatedUser = {
      id: 'student-b',
      email: 'b@campus.local',
      role: Role.STUDENT,
      jti: 'jti-b',
      exp: 9999999999,
    };

    const resA = await service.listPublicEvents({ page: 1, limit: 12 }, studentA);
    expect(resA.items[0]?.remainingCapacity).toBe(7);
    expect(resA.items[0]?.myRegistration).toEqual({
      id: 'reg-1',
      status: RegistrationStatus.WAITLISTED,
      waitlistPosition: 2,
    });

    const cacheKeys = [...store.keys()].filter((k) => k.startsWith('events:public:v0:'));
    expect(cacheKeys).toHaveLength(1);
    expect(store.get(cacheKeys[0] ?? '')).not.toContain('myRegistration');

    const resAnon = await service.listPublicEvents({ page: 1, limit: 12 });
    expect(resAnon.items[0]?.myRegistration).toBeNull();

    const resB = await service.listPublicEvents({ page: 1, limit: 12 }, studentB);
    expect(resB.items[0]?.myRegistration).toBeNull();

    // Repository catalog query executed only once despite 3 requests
    expect(repo.findPublicCatalog).toHaveBeenCalledTimes(1);

    // Corrupt cache entry safely degrades to cache miss
    store.set(cacheKeys[0] ?? '', '{broken-json');
    await expect(cache.getPublicCatalog('0', { page: 1, limit: 12 })).resolves.toBeNull();
  });
});
