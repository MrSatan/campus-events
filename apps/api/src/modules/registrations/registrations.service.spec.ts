import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ErrorCode, EventCategory, EventStatus, RegistrationStatus } from '@campus-events/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AlreadyRegisteredError } from '../../common/errors/domain.errors.js';
import type {
  ITransactionManager,
  TransactionContext,
} from '../../core/prisma/transaction.interface.js';
import type { IRedisService } from '../../core/redis/redis.interface.js';
import { EventsCacheService, PUBLIC_EVENTS_VERSION_KEY } from '../events/events-cache.service.js';
import type { EventRecord, IEventsRepository } from '../events/events.repository.interface.js';
import type {
  IRegistrationsRepository,
  RegistrationRecord,
  StudentRegistrationRecord,
} from './registrations.repository.interface.js';
import { RegistrationsService } from './registrations.service.js';

function createMockRedis(): { redis: IRedisService; store: Map<string, string> } {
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
    del: vi.fn().mockResolvedValue(0),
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
    capacity: 2,
    status: EventStatus.PUBLISHED,
    cancelledAt: null,
    createdAt: new Date('2026-12-01T08:00:00.000Z'),
    updatedAt: new Date('2026-12-01T08:00:00.000Z'),
    ...overrides,
  };
}

function makeRegistrationRecord(overrides: Partial<RegistrationRecord> = {}): RegistrationRecord {
  return {
    id: '00000000-0000-4000-8000-000000000222',
    eventId: '00000000-0000-4000-8000-000000000111',
    userId: 'student-1',
    status: RegistrationStatus.CONFIRMED,
    promotedAt: null,
    cancelledAt: null,
    createdAt: new Date('2026-12-05T10:00:00.000Z'),
    updatedAt: new Date('2026-12-05T10:00:00.000Z'),
    ...overrides,
  };
}

function makeEventsRepoMock(overrides: Partial<IEventsRepository> = {}): IEventsRepository {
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

function makeRegistrationsRepoMock(
  overrides: Partial<IRegistrationsRepository> = {},
): IRegistrationsRepository {
  return {
    findActiveByEventAndUser: vi.fn().mockResolvedValue(null),
    countConfirmed: vi.fn().mockResolvedValue(0),
    create: vi.fn(),
    markCancelled: vi.fn(),
    findOldestWaitlisted: vi.fn().mockResolvedValue([]),
    promoteManyToConfirmed: vi.fn().mockResolvedValue(0),
    getWaitlistPosition: vi.fn().mockResolvedValue(1),
    findMyRegistrations: vi.fn().mockResolvedValue([]),
    findEventParticipants: vi.fn().mockResolvedValue({ confirmed: [], waitlisted: [] }),
    ...overrides,
  };
}

describe('RegistrationsService (Unit R1-R5, R7)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('allocates CONFIRMED when below capacity (R1), WAITLISTED with FIFO position when full (R2), and invalidates cache', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T10:00:00.000Z'));

    const event = makeEventRecord({ capacity: 2 });
    const confirmedRow = makeRegistrationRecord({
      id: 'reg-1',
      status: RegistrationStatus.CONFIRMED,
    });
    const waitlistedRow = makeRegistrationRecord({
      id: 'reg-2',
      userId: 'student-3',
      status: RegistrationStatus.WAITLISTED,
    });

    const eventsRepo = makeEventsRepoMock({ findById: vi.fn().mockResolvedValue(event) });
    const regsRepo = makeRegistrationsRepoMock({
      countConfirmed: vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2),
      create: vi.fn().mockResolvedValueOnce(confirmedRow).mockResolvedValueOnce(waitlistedRow),
      getWaitlistPosition: vi.fn().mockResolvedValue(3),
    });
    const { redis, store } = createMockRedis();
    const service = new RegistrationsService(
      regsRepo,
      eventsRepo,
      createTxManager(true),
      new EventsCacheService(redis),
    );

    const confirmedDto = await service.registerForEvent(event.id, 'student-1');
    expect(confirmedDto).toMatchObject({
      id: 'reg-1',
      status: RegistrationStatus.CONFIRMED,
      waitlistPosition: null,
    });
    expect(regsRepo.getWaitlistPosition).not.toHaveBeenCalled();

    const waitlistedDto = await service.registerForEvent(event.id, 'student-3');
    expect(waitlistedDto).toMatchObject({
      id: 'reg-2',
      status: RegistrationStatus.WAITLISTED,
      waitlistPosition: 3,
    });
    expect(store.get(PUBLIC_EVENTS_VERSION_KEY)).toBe('2');
  });

  it('promotes earliest waitlisted student on CONFIRMED cancellation (R3) and does not promote on WAITLISTED cancellation', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T10:00:00.000Z'));

    const event = makeEventRecord({ capacity: 2 });
    const confirmedActive = makeRegistrationRecord({
      id: 'reg-confirmed',
      status: RegistrationStatus.CONFIRMED,
    });
    const waitlistedActive = makeRegistrationRecord({
      id: 'reg-waitlisted',
      userId: 'student-2',
      status: RegistrationStatus.WAITLISTED,
    });
    const earliestWaitlisted = makeRegistrationRecord({
      id: 'reg-next',
      userId: 'student-3',
      status: RegistrationStatus.WAITLISTED,
    });

    const eventsRepo = makeEventsRepoMock({ findById: vi.fn().mockResolvedValue(event) });
    const regsRepo = makeRegistrationsRepoMock({
      findActiveByEventAndUser: vi
        .fn()
        .mockResolvedValueOnce(confirmedActive)
        .mockResolvedValueOnce(waitlistedActive),
      markCancelled: vi
        .fn()
        .mockResolvedValueOnce({
          ...confirmedActive,
          status: RegistrationStatus.CANCELLED,
          cancelledAt: new Date('2026-12-10T10:00:00.000Z'),
        })
        .mockResolvedValueOnce({
          ...waitlistedActive,
          status: RegistrationStatus.CANCELLED,
          cancelledAt: new Date('2026-12-10T10:00:00.000Z'),
        }),
      countConfirmed: vi.fn().mockResolvedValue(1),
      findOldestWaitlisted: vi.fn().mockResolvedValue([earliestWaitlisted]),
      promoteManyToConfirmed: vi.fn().mockResolvedValue(1),
    });

    const { redis } = createMockRedis();
    const service = new RegistrationsService(
      regsRepo,
      eventsRepo,
      createTxManager(true),
      new EventsCacheService(redis),
    );

    const cancelledConfirmed = await service.cancelMyRegistration(event.id, 'student-1');
    expect(cancelledConfirmed.status).toBe(RegistrationStatus.CANCELLED);
    expect(regsRepo.findOldestWaitlisted).toHaveBeenCalledTimes(1);
    expect(regsRepo.promoteManyToConfirmed).toHaveBeenCalledWith(
      ['reg-next'],
      expect.any(Date),
      expect.anything(),
    );

    const cancelledWaitlisted = await service.cancelMyRegistration(event.id, 'student-2');
    expect(cancelledWaitlisted.status).toBe(RegistrationStatus.CANCELLED);
    expect(regsRepo.findOldestWaitlisted).toHaveBeenCalledTimes(1);
    expect(regsRepo.promoteManyToConfirmed).toHaveBeenCalledTimes(1);
  });

  it('rejects duplicates (R4 pre-check & P2002 fallback), started events (R5), cancelled events (R7), and missing rows', async () => {
    vi.useFakeTimers();
    const startsAt = new Date('2026-12-20T09:00:00.000Z');
    vi.setSystemTime(new Date('2026-12-19T09:00:00.000Z'));

    const openEvent = makeEventRecord({ startsAt });
    const cancelledEvent = makeEventRecord({
      startsAt,
      status: EventStatus.CANCELLED,
      cancelledAt: new Date('2026-12-18T12:00:00.000Z'),
    });

    const { redis } = createMockRedis();
    const cache = new EventsCacheService(redis);

    // R4 pre-check
    const precheckDupService = new RegistrationsService(
      makeRegistrationsRepoMock({
        findActiveByEventAndUser: vi.fn().mockResolvedValue(makeRegistrationRecord()),
      }),
      makeEventsRepoMock({ findById: vi.fn().mockResolvedValue(openEvent) }),
      createTxManager(true),
      cache,
    );
    await expect(precheckDupService.registerForEvent(openEvent.id, 'student-1')).rejects.toThrow(
      ConflictException,
    );

    // R4 defensive AlreadyRegisteredError translation
    const raceDupService = new RegistrationsService(
      makeRegistrationsRepoMock({
        create: vi.fn().mockRejectedValue(new AlreadyRegisteredError(openEvent.id, 'student-1')),
      }),
      makeEventsRepoMock({ findById: vi.fn().mockResolvedValue(openEvent) }),
      createTxManager(true),
      cache,
    );
    try {
      await raceDupService.registerForEvent(openEvent.id, 'student-1');
      throw new Error('Expected ConflictException');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: ErrorCode.ALREADY_REGISTERED,
      });
    }

    // R7 cancelled event blocks register and cancel
    const cancelledService = new RegistrationsService(
      makeRegistrationsRepoMock(),
      makeEventsRepoMock({ findById: vi.fn().mockResolvedValue(cancelledEvent) }),
      createTxManager(true),
      cache,
    );
    try {
      await cancelledService.registerForEvent(cancelledEvent.id, 'student-1');
      throw new Error('Expected EVENT_CANCELLED');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: ErrorCode.EVENT_CANCELLED,
      });
    }
    try {
      await cancelledService.cancelMyRegistration(cancelledEvent.id, 'student-1');
      throw new Error('Expected EVENT_CANCELLED');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: ErrorCode.EVENT_CANCELLED,
      });
    }

    // R5 exact boundary: now === startsAt rejects both register and cancel
    vi.setSystemTime(startsAt);
    const startedService = new RegistrationsService(
      makeRegistrationsRepoMock(),
      makeEventsRepoMock({ findById: vi.fn().mockResolvedValue(openEvent) }),
      createTxManager(true),
      cache,
    );
    try {
      await startedService.registerForEvent(openEvent.id, 'student-1');
      throw new Error('Expected EVENT_ALREADY_STARTED');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: ErrorCode.EVENT_ALREADY_STARTED,
      });
    }
    try {
      await startedService.cancelMyRegistration(openEvent.id, 'student-1');
      throw new Error('Expected EVENT_ALREADY_STARTED');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: ErrorCode.EVENT_ALREADY_STARTED,
      });
    }

    // Missing event / missing active registration
    vi.setSystemTime(new Date('2026-12-10T10:00:00.000Z'));
    const missingEventService = new RegistrationsService(
      makeRegistrationsRepoMock(),
      makeEventsRepoMock(),
      createTxManager(false),
      cache,
    );
    await expect(missingEventService.registerForEvent(openEvent.id, 'student-1')).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      missingEventService.cancelMyRegistration(openEvent.id, 'student-1'),
    ).rejects.toThrow(NotFoundException);
    await expect(missingEventService.getEventParticipants(openEvent.id, 'org-1')).rejects.toThrow(
      NotFoundException,
    );

    const noActiveRegService = new RegistrationsService(
      makeRegistrationsRepoMock({ findActiveByEventAndUser: vi.fn().mockResolvedValue(null) }),
      makeEventsRepoMock({ findById: vi.fn().mockResolvedValue(openEvent) }),
      createTxManager(true),
      cache,
    );
    try {
      await noActiveRegService.cancelMyRegistration(openEvent.id, 'student-1');
      throw new Error('Expected REGISTRATION_NOT_FOUND');
    } catch (error) {
      expect(error).toBeInstanceOf(NotFoundException);
      expect((error as NotFoundException).getResponse()).toMatchObject({
        code: ErrorCode.REGISTRATION_NOT_FOUND,
      });
    }
  });

  it('returns R7 cancelled events in getMyEvents and enforces organizer ownership on getEventParticipants', async () => {
    const cancelledEventRow: StudentRegistrationRecord = {
      ...makeRegistrationRecord({ status: RegistrationStatus.CONFIRMED }),
      waitlistPosition: null,
      event: {
        id: 'event-cancelled',
        title: 'نشست لغوشده',
        category: EventCategory.OTHER,
        startsAt: new Date('2026-12-22T10:00:00.000Z'),
        endsAt: new Date('2026-12-22T12:00:00.000Z'),
        location: 'تالار ۱',
        capacity: 30,
        status: EventStatus.CANCELLED,
        cancelledAt: new Date('2026-12-12T08:00:00.000Z'),
        organizerName: 'دکتر رضایی',
      },
    };

    const { redis } = createMockRedis();
    const service = new RegistrationsService(
      makeRegistrationsRepoMock({
        findMyRegistrations: vi.fn().mockResolvedValue([cancelledEventRow]),
      }),
      makeEventsRepoMock({
        findById: vi.fn().mockResolvedValue(makeEventRecord({ organizerId: 'org-owner' })),
      }),
      createTxManager(true),
      new EventsCacheService(redis),
    );

    const myEvents = await service.getMyEvents('student-1');
    expect(myEvents.items).toHaveLength(1);
    expect(myEvents.items[0]?.event.status).toBe(EventStatus.CANCELLED);

    try {
      await service.getEventParticipants('00000000-0000-4000-8000-000000000111', 'org-other');
      throw new Error('Expected NOT_EVENT_OWNER');
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: ErrorCode.NOT_EVENT_OWNER,
      });
    }
  });
});
