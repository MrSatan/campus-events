import type {
  EventDto,
  OrganizerEventItemDto,
  PaginationMetaDto,
  PublicEventItemDto,
} from '@campus-events/shared';
import type {
  EventDetailRecord,
  EventRecord,
  EventUserRegistrationState,
  OrganizerEventRecord,
  PublicEventRecord,
} from './events.repository.interface.js';

/**
 * Anonymous cached catalog entry (never stores user-specific `myRegistration`).
 */
export type CachedPublicEventItem = Omit<PublicEventItemDto, 'myRegistration'>;

/**
 * Anonymous cached catalog page stored in Redis under a versioned key.
 */
export interface CachedPublicCatalog {
  items: CachedPublicEventItem[];
  meta: PaginationMetaDto;
}

function computeRemainingCapacity(capacity: number, confirmedCount: number): number {
  return Math.max(0, capacity - confirmedCount);
}

/**
 * Projects a persisted `EventRecord` onto the shared `EventDto`.
 */
export function toEventDto(record: EventRecord): EventDto {
  return {
    id: record.id,
    organizerId: record.organizerId,
    title: record.title,
    description: record.description,
    category: record.category,
    startsAt: record.startsAt.toISOString(),
    endsAt: record.endsAt.toISOString(),
    location: record.location,
    capacity: record.capacity,
    status: record.status,
    cancelledAt: record.cancelledAt ? record.cancelledAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/**
 * Projects a public catalog record onto its user-agnostic cacheable representation.
 */
export function toCachedPublicEventItem(record: PublicEventRecord): CachedPublicEventItem {
  return {
    ...toEventDto(record),
    organizerName: record.organizerName,
    confirmedCount: record.confirmedCount,
    remainingCapacity: computeRemainingCapacity(record.capacity, record.confirmedCount),
  };
}

/**
 * Merges a user-specific registration overlay onto a cached public catalog item.
 */
export function attachMyRegistration(
  item: CachedPublicEventItem,
  myRegistration: EventUserRegistrationState | null,
): PublicEventItemDto {
  return {
    ...item,
    myRegistration: myRegistration ? { ...myRegistration } : null,
  };
}

/**
 * Projects a full event detail record onto `PublicEventItemDto`.
 */
export function toEventDetailDto(record: EventDetailRecord): PublicEventItemDto {
  return attachMyRegistration(toCachedPublicEventItem(record), record.myRegistration);
}

/**
 * Projects an organizer event summary onto `OrganizerEventItemDto`.
 */
export function toOrganizerEventItemDto(record: OrganizerEventRecord): OrganizerEventItemDto {
  return {
    ...toEventDto(record),
    confirmedCount: record.confirmedCount,
    waitlistedCount: record.waitlistedCount,
    remainingCapacity: computeRemainingCapacity(record.capacity, record.confirmedCount),
  };
}
