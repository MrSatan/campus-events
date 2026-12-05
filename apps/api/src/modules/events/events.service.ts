import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ErrorCode,
  EventStatus,
  type CreateEventDto,
  type EventDto,
  type ListEventsQueryDto,
  type OrganizerEventsListResponseDto,
  type PublicEventItemDto,
  type PublicEventsListResponseDto,
  type UpdateEventDto,
} from '@campus-events/shared';
import type { AuthenticatedUser } from '../../common/types/authenticated-user.type.js';
import { TRANSACTION_MANAGER } from '../../core/prisma/prisma.constants.js';
import type {
  ITransactionManager,
  TransactionContext,
} from '../../core/prisma/transaction.interface.js';
import { EventsCacheService } from './events-cache.service.js';
import {
  attachMyRegistration,
  toCachedPublicEventItem,
  toEventDetailDto,
  toEventDto,
  toOrganizerEventItemDto,
} from './events.mapper.js';
import {
  EVENTS_REPOSITORY,
  type EventRecord,
  type EventUserRegistrationState,
  type IEventsRepository,
  type UpdateEventInput,
} from './events.repository.interface.js';

function assertValidTimeRange(startsAt: Date, endsAt: Date): void {
  if (endsAt.getTime() <= startsAt.getTime()) {
    throw new BadRequestException({
      code: ErrorCode.VALIDATION_ERROR,
      message: 'اطلاعات ورودی نامعتبر است.',
      details: {
        fieldErrors: {
          endsAt: ['زمان پایان رویداد باید بعد از زمان شروع باشد.'],
        },
      },
    });
  }
}

function buildUpdateInput(dto: UpdateEventDto): UpdateEventInput {
  return {
    ...(dto.title !== undefined ? { title: dto.title } : {}),
    ...(dto.description !== undefined ? { description: dto.description } : {}),
    ...(dto.category !== undefined ? { category: dto.category } : {}),
    ...(dto.startsAt !== undefined ? { startsAt: new Date(dto.startsAt) } : {}),
    ...(dto.endsAt !== undefined ? { endsAt: new Date(dto.endsAt) } : {}),
    ...(dto.location !== undefined ? { location: dto.location } : {}),
    ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
  };
}

/**
 * Domain service owning event lifecycle management, organizer ownership checks,
 * capacity integrity + waitlist promotion (R6), cancellation visibility rules (R7),
 * and versioned public catalog caching.
 */
@Injectable()
export class EventsService {
  constructor(
    @Inject(EVENTS_REPOSITORY) private readonly eventsRepository: IEventsRepository,
    @Inject(TRANSACTION_MANAGER) private readonly transactionManager: ITransactionManager,
    private readonly eventsCache: EventsCacheService,
  ) {}

  async listPublicEvents(
    query: ListEventsQueryDto,
    actor?: AuthenticatedUser,
  ): Promise<PublicEventsListResponseDto> {
    const cacheVersion = await this.eventsCache.getPublicCatalogVersion();
    let baseCatalog = await this.eventsCache.getPublicCatalog(cacheVersion, query);

    if (!baseCatalog) {
      const paginated = await this.eventsRepository.findPublicCatalog({
        now: new Date(),
        search: query.search,
        category: query.category,
        page: query.page,
        limit: query.limit,
      });

      baseCatalog = {
        items: paginated.items.map(toCachedPublicEventItem),
        meta: {
          total: paginated.total,
          page: paginated.page,
          limit: paginated.limit,
          totalPages: Math.max(1, Math.ceil(paginated.total / paginated.limit)),
        },
      };

      await this.eventsCache.setPublicCatalog(cacheVersion, query, baseCatalog);
    }

    let userRegistrations = new Map<string, EventUserRegistrationState>();
    if (actor && baseCatalog.items.length > 0) {
      userRegistrations = await this.eventsRepository.findUserRegistrationsForEvents(
        actor.id,
        baseCatalog.items.map((item) => item.id),
      );
    }

    return {
      items: baseCatalog.items.map((item) =>
        attachMyRegistration(item, userRegistrations.get(item.id) ?? null),
      ),
      meta: baseCatalog.meta,
    };
  }

  async listOrganizerEvents(organizerId: string): Promise<OrganizerEventsListResponseDto> {
    const events = await this.eventsRepository.findByOrganizer(organizerId);
    return {
      items: events.map(toOrganizerEventItemDto),
    };
  }

  async getEventById(eventId: string, actor?: AuthenticatedUser): Promise<PublicEventItemDto> {
    const detail = await this.eventsRepository.findDetailById(eventId, actor?.id);
    if (!detail) {
      throw new NotFoundException({
        code: ErrorCode.EVENT_NOT_FOUND,
        message: 'رویداد مورد نظر یافت نشد.',
      });
    }
    return toEventDetailDto(detail);
  }

  async createEvent(actorId: string, dto: CreateEventDto): Promise<EventDto> {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    assertValidTimeRange(startsAt, endsAt);

    const created = await this.eventsRepository.create({
      organizerId: actorId,
      title: dto.title,
      description: dto.description,
      category: dto.category,
      startsAt,
      endsAt,
      location: dto.location,
      capacity: dto.capacity,
    });

    await this.eventsCache.invalidatePublicCatalog();
    return toEventDto(created);
  }

  async updateEvent(actorId: string, eventId: string, dto: UpdateEventDto): Promise<EventDto> {
    const updated = await this.transactionManager.runInTransaction(async (tx) => {
      const existing = await this.lockAndLoadOwnedEvent(tx, eventId, actorId, 'ویرایش');

      if (existing.status === EventStatus.CANCELLED) {
        throw new ConflictException({
          code: ErrorCode.EVENT_CANCELLED,
          message: 'رویداد لغوشده قابل ویرایش نیست.',
        });
      }

      const effectiveStartsAt =
        dto.startsAt !== undefined ? new Date(dto.startsAt) : existing.startsAt;
      const effectiveEndsAt = dto.endsAt !== undefined ? new Date(dto.endsAt) : existing.endsAt;
      assertValidTimeRange(effectiveStartsAt, effectiveEndsAt);

      let confirmedCount: number | undefined;
      if (dto.capacity !== undefined) {
        confirmedCount = await this.eventsRepository.countConfirmedRegistrations(eventId, tx);
        if (dto.capacity < confirmedCount) {
          throw new ConflictException({
            code: ErrorCode.CAPACITY_BELOW_CONFIRMED,
            message: 'ظرفیت جدید نمی‌تواند کمتر از تعداد ثبت‌نام‌های قطعی فعلی باشد.',
            details: {
              confirmedCount,
              requestedCapacity: dto.capacity,
            },
          });
        }
      }

      const saved = await this.eventsRepository.update(eventId, buildUpdateInput(dto), tx);

      if (
        dto.capacity !== undefined &&
        confirmedCount !== undefined &&
        dto.capacity > confirmedCount
      ) {
        const availableSlots = dto.capacity - confirmedCount;
        await this.eventsRepository.promoteWaitlistedRegistrations(
          eventId,
          availableSlots,
          new Date(),
          tx,
        );
      }

      return saved;
    });

    await this.eventsCache.invalidatePublicCatalog();
    return toEventDto(updated);
  }

  async cancelEvent(actorId: string, eventId: string): Promise<EventDto> {
    const cancelled = await this.transactionManager.runInTransaction(async (tx) => {
      const existing = await this.lockAndLoadOwnedEvent(tx, eventId, actorId, 'لغو');

      if (existing.status === EventStatus.CANCELLED) {
        throw new ConflictException({
          code: ErrorCode.EVENT_ALREADY_CANCELLED,
          message: 'این رویداد پیش‌تر لغو شده است.',
        });
      }

      return this.eventsRepository.markCancelled(eventId, new Date(), tx);
    });

    await this.eventsCache.invalidatePublicCatalog();
    return toEventDto(cancelled);
  }

  private async lockAndLoadOwnedEvent(
    tx: TransactionContext,
    eventId: string,
    actorId: string,
    actionLabel: string,
  ): Promise<EventRecord> {
    const locked = await this.transactionManager.lockEventRow(tx, eventId);
    if (!locked) {
      throw new NotFoundException({
        code: ErrorCode.EVENT_NOT_FOUND,
        message: 'رویداد مورد نظر یافت نشد.',
      });
    }

    const existing = await this.eventsRepository.findById(eventId, tx);
    if (!existing) {
      throw new NotFoundException({
        code: ErrorCode.EVENT_NOT_FOUND,
        message: 'رویداد مورد نظر یافت نشد.',
      });
    }

    if (existing.organizerId !== actorId) {
      throw new ForbiddenException({
        code: ErrorCode.NOT_EVENT_OWNER,
        message: `شما مجاز به ${actionLabel} رویداد سایر برگزارکنندگان نیستید.`,
      });
    }

    return existing;
  }
}
