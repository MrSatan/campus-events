import type {
  EventParticipantDto,
  EventParticipantsResponseDto,
  RegistrationSummaryDto,
  StudentRegistrationItemDto,
} from '@campus-events/shared';
import type {
  EventParticipantRecord,
  EventParticipantsResult,
  RegistrationRecord,
  StudentRegistrationRecord,
} from './registrations.repository.interface.js';

/**
 * Projects a registration persistence record onto `RegistrationSummaryDto`.
 */
export function toRegistrationSummaryDto(
  record: RegistrationRecord,
  waitlistPosition: number | null,
): RegistrationSummaryDto {
  return {
    id: record.id,
    eventId: record.eventId,
    status: record.status,
    waitlistPosition,
    createdAt: record.createdAt.toISOString(),
    promotedAt: record.promotedAt ? record.promotedAt.toISOString() : null,
    cancelledAt: record.cancelledAt ? record.cancelledAt.toISOString() : null,
  };
}

/**
 * Projects a student registration joined with event metadata onto `StudentRegistrationItemDto`.
 */
export function toStudentRegistrationItemDto(
  record: StudentRegistrationRecord,
): StudentRegistrationItemDto {
  return {
    ...toRegistrationSummaryDto(record, record.waitlistPosition),
    event: {
      id: record.event.id,
      title: record.event.title,
      category: record.event.category,
      startsAt: record.event.startsAt.toISOString(),
      endsAt: record.event.endsAt.toISOString(),
      location: record.event.location,
      capacity: record.event.capacity,
      status: record.event.status,
      cancelledAt: record.event.cancelledAt ? record.event.cancelledAt.toISOString() : null,
      organizerName: record.event.organizerName,
    },
  };
}

/**
 * Projects an organizer participant record onto `EventParticipantDto`.
 */
export function toEventParticipantDto(record: EventParticipantRecord): EventParticipantDto {
  return {
    registrationId: record.registrationId,
    userId: record.userId,
    fullName: record.fullName,
    email: record.email,
    status: record.status,
    waitlistPosition: record.waitlistPosition,
    createdAt: record.createdAt.toISOString(),
    promotedAt: record.promotedAt ? record.promotedAt.toISOString() : null,
  };
}

/**
 * Projects separated confirmed and waitlisted rosters onto `EventParticipantsResponseDto`.
 */
export function toEventParticipantsResponseDto(
  result: EventParticipantsResult,
): EventParticipantsResponseDto {
  return {
    confirmed: result.confirmed.map(toEventParticipantDto),
    waitlisted: result.waitlisted.map(toEventParticipantDto),
  };
}
