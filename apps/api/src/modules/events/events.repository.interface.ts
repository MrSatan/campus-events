import type { EventCategory, EventStatus, RegistrationStatus } from '@campus-events/shared';
import type {
  PaginatedResult,
  PaginationQuery,
} from '../../common/repositories/pagination.interface.js';
import type { TransactionContext } from '../../core/prisma/transaction.interface.js';

/**
 * Injection token for `IEventsRepository`.
 */
export const EVENTS_REPOSITORY = Symbol('EVENTS_REPOSITORY');

/**
 * Core event persistence record.
 */
export interface EventRecord {
  id: string;
  organizerId: string;
  title: string;
  description: string;
  category: EventCategory;
  startsAt: Date;
  endsAt: Date;
  location: string;
  capacity: number;
  status: EventStatus;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Public event catalog item with precomputed confirmed count (zero N+1).
 */
export interface PublicEventRecord extends EventRecord {
  organizerName: string;
  confirmedCount: number;
}

/**
 * Organizer-owned event summary including confirmed and waitlisted counts.
 */
export interface OrganizerEventRecord extends EventRecord {
  confirmedCount: number;
  waitlistedCount: number;
}

/**
 * Optional caller registration state merged onto event details when authenticated.
 */
export interface EventUserRegistrationState {
  id: string;
  status: RegistrationStatus;
  waitlistPosition: number | null;
}

/**
 * Full event detail projection including organizer metadata and confirmed count.
 */
export interface EventDetailRecord extends PublicEventRecord {
  myRegistration: EventUserRegistrationState | null;
}

/**
 * Input payload for creating an event.
 */
export interface CreateEventInput {
  organizerId: string;
  title: string;
  description: string;
  category: EventCategory;
  startsAt: Date;
  endsAt: Date;
  location: string;
  capacity: number;
}

/**
 * Input payload for partially updating an event.
 */
export interface UpdateEventInput {
  title?: string;
  description?: string;
  category?: EventCategory;
  startsAt?: Date;
  endsAt?: Date;
  location?: string;
  capacity?: number;
}

/**
 * Filter and pagination parameters for public catalog queries.
 */
export interface ListPublicEventsQuery extends PaginationQuery {
  now: Date;
  search?: string;
  category?: EventCategory;
}

/**
 * Persistence contract for academic events and catalog queries.
 */
export interface IEventsRepository {
  findById(id: string, tx?: TransactionContext): Promise<EventRecord | null>;
  findPublicCatalog(query: ListPublicEventsQuery): Promise<PaginatedResult<PublicEventRecord>>;
  findByOrganizer(organizerId: string): Promise<OrganizerEventRecord[]>;
  findDetailById(id: string, userId?: string): Promise<EventDetailRecord | null>;
  findUserRegistrationsForEvents(
    userId: string,
    eventIds: string[],
  ): Promise<Map<string, EventUserRegistrationState>>;
  countConfirmedRegistrations(eventId: string, tx?: TransactionContext): Promise<number>;
  promoteWaitlistedRegistrations(
    eventId: string,
    limit: number,
    promotedAt: Date,
    tx?: TransactionContext,
  ): Promise<number>;
  create(input: CreateEventInput, tx?: TransactionContext): Promise<EventRecord>;
  update(id: string, input: UpdateEventInput, tx?: TransactionContext): Promise<EventRecord>;
  markCancelled(id: string, cancelledAt: Date, tx?: TransactionContext): Promise<EventRecord>;
}
