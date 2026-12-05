import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { EventCategory, EventStatus, RegistrationStatus } from '@campus-events/shared';
import { AlreadyRegisteredError } from '../../common/errors/domain.errors.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import type { TransactionContext } from '../../core/prisma/transaction.interface.js';
import {
  Prisma,
  RegistrationStatus as PrismaRegistrationStatus,
} from '../../generated/prisma/client.js';
import type {
  CreateRegistrationInput,
  EventParticipantRecord,
  EventParticipantsResult,
  IRegistrationsRepository,
  RegistrationRecord,
  StudentRegistrationRecord,
} from './registrations.repository.interface.js';

const REGISTRATION_SELECT = {
  id: true,
  eventId: true,
  userId: true,
  status: true,
  promotedAt: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

type SelectedRegistration = Prisma.RegistrationGetPayload<{ select: typeof REGISTRATION_SELECT }>;

interface RawRegistrationRow {
  id: string;
  eventId: string;
  userId: string;
  status: string;
  promotedAt: Date | string | null;
  cancelledAt: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface RawStudentRegistrationRow extends RawRegistrationRow {
  waitlistPosition: number | null;
  eventTitle: string;
  eventCategory: string;
  eventStartsAt: Date | string;
  eventEndsAt: Date | string;
  eventLocation: string;
  eventCapacity: number;
  eventStatus: string;
  eventCancelledAt: Date | string | null;
  organizerName: string;
}

interface RawParticipantRow {
  registrationId: string;
  userId: string;
  fullName: string;
  email: string;
  status: string;
  createdAt: Date | string;
  promotedAt: Date | string | null;
}

const VALID_CATEGORIES = new Set<string>(Object.values(EventCategory));
const VALID_EVENT_STATUSES = new Set<string>(Object.values(EventStatus));
const VALID_REGISTRATION_STATUSES = new Set<string>(Object.values(RegistrationStatus));

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function toNullableDate(value: Date | string | null): Date | null {
  return value === null ? null : toDate(value);
}

function toRegistrationStatus(status: string): RegistrationStatus {
  if (VALID_REGISTRATION_STATUSES.has(status)) {
    return status as RegistrationStatus;
  }
  throw new Error(`Unexpected registration status: ${status}`);
}

function toEventCategory(category: string): EventCategory {
  if (VALID_CATEGORIES.has(category)) {
    return category as EventCategory;
  }
  throw new Error(`Unexpected event category: ${category}`);
}

function toEventStatus(status: string): EventStatus {
  if (VALID_EVENT_STATUSES.has(status)) {
    return status as EventStatus;
  }
  throw new Error(`Unexpected event status: ${status}`);
}

function toPrismaStatus(status: RegistrationStatus): PrismaRegistrationStatus {
  return status;
}

function mapRegistrationRecord(row: SelectedRegistration): RegistrationRecord {
  return {
    id: row.id,
    eventId: row.eventId,
    userId: row.userId,
    status: toRegistrationStatus(row.status),
    promotedAt: row.promotedAt,
    cancelledAt: row.cancelledAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapRawRegistrationRecord(row: RawRegistrationRow): RegistrationRecord {
  return {
    id: row.id,
    eventId: row.eventId,
    userId: row.userId,
    status: toRegistrationStatus(row.status),
    promotedAt: toNullableDate(row.promotedAt),
    cancelledAt: toNullableDate(row.cancelledAt),
    createdAt: toDate(row.createdAt),
    updatedAt: toDate(row.updatedAt),
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }
  if (error.code === 'P2002') {
    return true;
  }
  return error.code === 'P2010' && error.meta?.['code'] === '23505';
}

/**
 * Prisma 7 implementation of `IRegistrationsRepository`.
 * Uses `clock_timestamp()` inside locked inserts for deterministic FIFO ordering and
 * single-query projections for waitlist positions, My Events, and participant rosters (zero N+1).
 */
@Injectable()
export class PrismaRegistrationsRepository implements IRegistrationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  private client(tx?: TransactionContext): PrismaService | TransactionContext {
    return tx ?? this.prisma;
  }

  async findActiveByEventAndUser(
    eventId: string,
    userId: string,
    tx?: TransactionContext,
  ): Promise<RegistrationRecord | null> {
    const row = await this.client(tx).registration.findFirst({
      where: {
        eventId,
        userId,
        status: {
          in: [PrismaRegistrationStatus.CONFIRMED, PrismaRegistrationStatus.WAITLISTED],
        },
      },
      select: REGISTRATION_SELECT,
    });
    return row ? mapRegistrationRecord(row) : null;
  }

  countConfirmed(eventId: string, tx?: TransactionContext): Promise<number> {
    return this.client(tx).registration.count({
      where: {
        eventId,
        status: PrismaRegistrationStatus.CONFIRMED,
      },
    });
  }

  async create(
    input: CreateRegistrationInput,
    tx?: TransactionContext,
  ): Promise<RegistrationRecord> {
    const id = randomUUID();
    try {
      const rows = await this.client(tx).$queryRaw<RawRegistrationRow[]>`
        INSERT INTO "registrations" (
          "id",
          "event_id",
          "user_id",
          "status",
          "created_at",
          "updated_at"
        )
        VALUES (
          ${id}::uuid,
          ${input.eventId}::uuid,
          ${input.userId}::uuid,
          ${toPrismaStatus(input.status)}::"RegistrationStatus",
          clock_timestamp(),
          clock_timestamp()
        )
        RETURNING
          "id",
          "event_id" AS "eventId",
          "user_id" AS "userId",
          "status"::text AS "status",
          "promoted_at" AS "promotedAt",
          "cancelled_at" AS "cancelledAt",
          "created_at" AS "createdAt",
          "updated_at" AS "updatedAt"
      `;

      const created = rows[0];
      if (!created) {
        throw new Error('Registration insert returned no row.');
      }
      return mapRawRegistrationRecord(created);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new AlreadyRegisteredError(input.eventId, input.userId);
      }
      throw error;
    }
  }

  async markCancelled(
    id: string,
    cancelledAt: Date,
    tx?: TransactionContext,
  ): Promise<RegistrationRecord> {
    const updated = await this.client(tx).registration.update({
      where: { id },
      data: {
        status: PrismaRegistrationStatus.CANCELLED,
        cancelledAt,
      },
      select: REGISTRATION_SELECT,
    });
    return mapRegistrationRecord(updated);
  }

  async findOldestWaitlisted(
    eventId: string,
    limit: number,
    tx?: TransactionContext,
  ): Promise<RegistrationRecord[]> {
    if (limit <= 0) {
      return [];
    }

    const rows = await this.client(tx).registration.findMany({
      where: {
        eventId,
        status: PrismaRegistrationStatus.WAITLISTED,
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: limit,
      select: REGISTRATION_SELECT,
    });

    return rows.map(mapRegistrationRecord);
  }

  async promoteManyToConfirmed(
    ids: string[],
    promotedAt: Date,
    tx?: TransactionContext,
  ): Promise<number> {
    if (ids.length === 0) {
      return 0;
    }

    const result = await this.client(tx).registration.updateMany({
      where: {
        id: { in: ids },
        status: PrismaRegistrationStatus.WAITLISTED,
      },
      data: {
        status: PrismaRegistrationStatus.CONFIRMED,
        promotedAt,
      },
    });

    return result.count;
  }

  async getWaitlistPosition(
    eventId: string,
    registration: Pick<RegistrationRecord, 'id' | 'createdAt'>,
    tx?: TransactionContext,
  ): Promise<number> {
    const rows = await this.client(tx).$queryRaw<Array<{ position: number }>>`
      SELECT COUNT(*)::int AS "position"
      FROM "registrations" w
      INNER JOIN "registrations" target ON target.id = ${registration.id}::uuid
      WHERE w.event_id = ${eventId}::uuid
        AND w.status = 'WAITLISTED'
        AND target.event_id = ${eventId}::uuid
        AND target.status = 'WAITLISTED'
        AND (
          w.created_at < target.created_at
          OR (w.created_at = target.created_at AND w.id <= target.id)
        )
    `;
    return Number(rows[0]?.position ?? 0);
  }

  async findMyRegistrations(userId: string): Promise<StudentRegistrationRecord[]> {
    const rows = await this.prisma.$queryRaw<RawStudentRegistrationRow[]>`
      SELECT
        r.id,
        r.event_id AS "eventId",
        r.user_id AS "userId",
        r.status::text AS "status",
        r.promoted_at AS "promotedAt",
        r.cancelled_at AS "cancelledAt",
        r.created_at AS "createdAt",
        r.updated_at AS "updatedAt",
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
        END AS "waitlistPosition",
        e.title AS "eventTitle",
        e.category::text AS "eventCategory",
        e.starts_at AS "eventStartsAt",
        e.ends_at AS "eventEndsAt",
        e.location AS "eventLocation",
        e.capacity AS "eventCapacity",
        e.status::text AS "eventStatus",
        e.cancelled_at AS "eventCancelledAt",
        u.full_name AS "organizerName"
      FROM "registrations" r
      INNER JOIN "events" e ON e.id = r.event_id
      INNER JOIN "users" u ON u.id = e.organizer_id
      WHERE r.user_id = ${userId}::uuid
        AND r.status IN ('CONFIRMED', 'WAITLISTED')
      ORDER BY e.starts_at ASC, r.created_at DESC, r.id ASC
    `;

    return rows.map((row) => ({
      ...mapRawRegistrationRecord(row),
      waitlistPosition: row.waitlistPosition === null ? null : Number(row.waitlistPosition),
      event: {
        id: row.eventId,
        title: row.eventTitle,
        category: toEventCategory(row.eventCategory),
        startsAt: toDate(row.eventStartsAt),
        endsAt: toDate(row.eventEndsAt),
        location: row.eventLocation,
        capacity: Number(row.eventCapacity),
        status: toEventStatus(row.eventStatus),
        cancelledAt: toNullableDate(row.eventCancelledAt),
        organizerName: row.organizerName,
      },
    }));
  }

  async findEventParticipants(eventId: string): Promise<EventParticipantsResult> {
    const rows = await this.prisma.$queryRaw<RawParticipantRow[]>`
      SELECT
        r.id AS "registrationId",
        r.user_id AS "userId",
        u.full_name AS "fullName",
        u.email AS "email",
        r.status::text AS "status",
        r.created_at AS "createdAt",
        r.promoted_at AS "promotedAt"
      FROM "registrations" r
      INNER JOIN "users" u ON u.id = r.user_id
      WHERE r.event_id = ${eventId}::uuid
        AND r.status IN ('CONFIRMED', 'WAITLISTED')
      ORDER BY r.created_at ASC, r.id ASC
    `;

    const confirmed: EventParticipantRecord[] = [];
    const waitlisted: EventParticipantRecord[] = [];

    for (const row of rows) {
      const status = toRegistrationStatus(row.status);
      const baseRecord = {
        registrationId: row.registrationId,
        userId: row.userId,
        fullName: row.fullName,
        email: row.email,
        status,
        createdAt: toDate(row.createdAt),
        promotedAt: toNullableDate(row.promotedAt),
      };

      if (status === RegistrationStatus.CONFIRMED) {
        confirmed.push({
          ...baseRecord,
          waitlistPosition: null,
        });
      } else if (status === RegistrationStatus.WAITLISTED) {
        waitlisted.push({
          ...baseRecord,
          waitlistPosition: waitlisted.length + 1,
        });
      }
    }

    return { confirmed, waitlisted };
  }
}
