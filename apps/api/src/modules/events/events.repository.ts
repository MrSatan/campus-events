import { Injectable } from '@nestjs/common';
import { EventCategory, EventStatus, RegistrationStatus } from '@campus-events/shared';
import type { PaginatedResult } from '../../common/repositories/pagination.interface.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import type { TransactionContext } from '../../core/prisma/transaction.interface.js';
import {
  EventCategory as PrismaEventCategory,
  EventStatus as PrismaEventStatus,
  Prisma,
  RegistrationStatus as PrismaRegistrationStatus,
} from '../../generated/prisma/client.js';
import type {
  CreateEventInput,
  EventDetailRecord,
  EventRecord,
  EventUserRegistrationState,
  IEventsRepository,
  ListPublicEventsQuery,
  OrganizerEventRecord,
  PublicEventRecord,
  UpdateEventInput,
} from './events.repository.interface.js';

const EVENT_SELECT = {
  id: true,
  organizerId: true,
  title: true,
  description: true,
  category: true,
  startsAt: true,
  endsAt: true,
  location: true,
  capacity: true,
  status: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

const PUBLIC_EVENT_SELECT = {
  ...EVENT_SELECT,
  organizer: {
    select: {
      fullName: true,
    },
  },
  _count: {
    select: {
      registrations: {
        where: {
          status: PrismaRegistrationStatus.CONFIRMED,
        },
      },
    },
  },
} as const;

type SelectedEvent = Prisma.EventGetPayload<{ select: typeof EVENT_SELECT }>;
type SelectedPublicEvent = Prisma.EventGetPayload<{ select: typeof PUBLIC_EVENT_SELECT }>;

interface UserEventRegistrationRow {
  id: string;
  eventId: string;
  status: string;
  waitlistPosition: number | null;
}

function toSharedCategory(category: PrismaEventCategory): EventCategory {
  return category;
}

function toPrismaCategory(category: EventCategory): PrismaEventCategory {
  return category;
}

function toSharedStatus(status: PrismaEventStatus): EventStatus {
  return status;
}

function toActiveRegistrationStatus(status: string): RegistrationStatus {
  if (status === RegistrationStatus.CONFIRMED) {
    return RegistrationStatus.CONFIRMED;
  }
  if (status === RegistrationStatus.WAITLISTED) {
    return RegistrationStatus.WAITLISTED;
  }
  throw new Error(`Unexpected active registration status: ${status}`);
}

function mapEventRecord(row: SelectedEvent): EventRecord {
  return {
    id: row.id,
    organizerId: row.organizerId,
    title: row.title,
    description: row.description,
    category: toSharedCategory(row.category),
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    location: row.location,
    capacity: row.capacity,
    status: toSharedStatus(row.status),
    cancelledAt: row.cancelledAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapPublicEventRecord(row: SelectedPublicEvent): PublicEventRecord {
  return {
    ...mapEventRecord(row),
    organizerName: row.organizer.fullName,
    confirmedCount: row._count.registrations,
  };
}

/**
 * Prisma 7 implementation of `IEventsRepository` using filtered `_count`,
 * `groupBy`, and single-query waitlist position projection (zero N+1).
 */
@Injectable()
export class PrismaEventsRepository implements IEventsRepository {
  constructor(private readonly prisma: PrismaService) {}

  private client(tx?: TransactionContext): PrismaService | TransactionContext {
    return tx ?? this.prisma;
  }

  async findById(id: string, tx?: TransactionContext): Promise<EventRecord | null> {
    const row = await this.client(tx).event.findUnique({
      where: { id },
      select: EVENT_SELECT,
    });
    return row ? mapEventRecord(row) : null;
  }

  async findPublicCatalog(
    query: ListPublicEventsQuery,
  ): Promise<PaginatedResult<PublicEventRecord>> {
    const search = query.search?.trim();
    const where: Prisma.EventWhereInput = {
      status: PrismaEventStatus.PUBLISHED,
      startsAt: { gt: query.now },
      ...(query.category ? { category: toPrismaCategory(query.category) } : {}),
      ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
    };

    const skip = (query.page - 1) * query.limit;
    const [rows, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        select: PUBLIC_EVENT_SELECT,
        orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        skip,
        take: query.limit,
      }),
      this.prisma.event.count({ where }),
    ]);

    return {
      items: rows.map(mapPublicEventRecord),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async findByOrganizer(organizerId: string): Promise<OrganizerEventRecord[]> {
    const events = await this.prisma.event.findMany({
      where: { organizerId },
      select: EVENT_SELECT,
      orderBy: [{ startsAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
    });

    if (events.length === 0) {
      return [];
    }

    const counts = await this.prisma.registration.groupBy({
      by: ['eventId', 'status'],
      where: {
        eventId: { in: events.map((event) => event.id) },
        status: {
          in: [PrismaRegistrationStatus.CONFIRMED, PrismaRegistrationStatus.WAITLISTED],
        },
      },
      _count: { _all: true },
    });

    const countsByEvent = new Map<string, { confirmedCount: number; waitlistedCount: number }>();
    for (const group of counts) {
      const current = countsByEvent.get(group.eventId) ?? {
        confirmedCount: 0,
        waitlistedCount: 0,
      };
      if (group.status === PrismaRegistrationStatus.CONFIRMED) {
        current.confirmedCount = group._count._all;
      } else if (group.status === PrismaRegistrationStatus.WAITLISTED) {
        current.waitlistedCount = group._count._all;
      }
      countsByEvent.set(group.eventId, current);
    }

    return events.map((event) => {
      const summary = countsByEvent.get(event.id);
      return {
        ...mapEventRecord(event),
        confirmedCount: summary?.confirmedCount ?? 0,
        waitlistedCount: summary?.waitlistedCount ?? 0,
      };
    });
  }

  async findDetailById(id: string, userId?: string): Promise<EventDetailRecord | null> {
    const row = await this.prisma.event.findUnique({
      where: { id },
      select: PUBLIC_EVENT_SELECT,
    });

    if (!row) {
      return null;
    }

    let myRegistration: EventUserRegistrationState | null = null;
    if (userId) {
      const registrations = await this.findUserRegistrationsForEvents(userId, [id]);
      myRegistration = registrations.get(id) ?? null;
    }

    return {
      ...mapPublicEventRecord(row),
      myRegistration,
    };
  }

  async findUserRegistrationsForEvents(
    userId: string,
    eventIds: string[],
  ): Promise<Map<string, EventUserRegistrationState>> {
    const result = new Map<string, EventUserRegistrationState>();
    if (eventIds.length === 0) {
      return result;
    }

    const idParams = Prisma.join(eventIds.map((eventId) => Prisma.sql`${eventId}::uuid`));
    const rows = await this.prisma.$queryRaw<UserEventRegistrationRow[]>`
      SELECT
        r.id,
        r.event_id AS "eventId",
        r.status::text AS "status",
        CASE
          WHEN r.status = 'WAITLISTED' THEN (
            SELECT COUNT(*)::int
            FROM "registrations" w
            WHERE w.event_id = r.event_id
              AND w.status = 'WAITLISTED'
              AND (
                w.created_at < r.created_at
                OR (w.created_at = r.created_at AND w.id <= r.id)
              )
          )
          ELSE NULL
        END AS "waitlistPosition"
      FROM "registrations" r
      WHERE r.user_id = ${userId}::uuid
        AND r.event_id IN (${idParams})
        AND r.status IN ('CONFIRMED', 'WAITLISTED')
    `;

    for (const row of rows) {
      result.set(row.eventId, {
        id: row.id,
        status: toActiveRegistrationStatus(row.status),
        waitlistPosition: row.waitlistPosition === null ? null : Number(row.waitlistPosition),
      });
    }

    return result;
  }

  countConfirmedRegistrations(eventId: string, tx?: TransactionContext): Promise<number> {
    return this.client(tx).registration.count({
      where: {
        eventId,
        status: PrismaRegistrationStatus.CONFIRMED,
      },
    });
  }

  async promoteWaitlistedRegistrations(
    eventId: string,
    limit: number,
    promotedAt: Date,
    tx?: TransactionContext,
  ): Promise<number> {
    if (limit <= 0) {
      return 0;
    }

    const db = this.client(tx);
    const waitlisted = await db.registration.findMany({
      where: {
        eventId,
        status: PrismaRegistrationStatus.WAITLISTED,
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: limit,
      select: { id: true },
    });

    if (waitlisted.length === 0) {
      return 0;
    }

    const updated = await db.registration.updateMany({
      where: {
        id: { in: waitlisted.map((item) => item.id) },
        status: PrismaRegistrationStatus.WAITLISTED,
      },
      data: {
        status: PrismaRegistrationStatus.CONFIRMED,
        promotedAt,
      },
    });

    return updated.count;
  }

  async create(input: CreateEventInput, tx?: TransactionContext): Promise<EventRecord> {
    const created = await this.client(tx).event.create({
      data: {
        organizerId: input.organizerId,
        title: input.title,
        description: input.description,
        category: toPrismaCategory(input.category),
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        location: input.location,
        capacity: input.capacity,
        status: PrismaEventStatus.PUBLISHED,
      },
      select: EVENT_SELECT,
    });

    return mapEventRecord(created);
  }

  async update(id: string, input: UpdateEventInput, tx?: TransactionContext): Promise<EventRecord> {
    const updated = await this.client(tx).event.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.category !== undefined ? { category: toPrismaCategory(input.category) } : {}),
        ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
        ...(input.endsAt !== undefined ? { endsAt: input.endsAt } : {}),
        ...(input.location !== undefined ? { location: input.location } : {}),
        ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      },
      select: EVENT_SELECT,
    });

    return mapEventRecord(updated);
  }

  async markCancelled(
    id: string,
    cancelledAt: Date,
    tx?: TransactionContext,
  ): Promise<EventRecord> {
    const updated = await this.client(tx).event.update({
      where: { id },
      data: {
        status: PrismaEventStatus.CANCELLED,
        cancelledAt,
      },
      select: EVENT_SELECT,
    });

    return mapEventRecord(updated);
  }
}
