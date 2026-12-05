import type { EventCategory, EventStatus, RegistrationStatus } from '@campus-events/shared';
import type { TransactionContext } from '../../core/prisma/transaction.interface.js';

/**
 * Injection token for `IRegistrationsRepository`.
 */
export const REGISTRATIONS_REPOSITORY = Symbol('REGISTRATIONS_REPOSITORY');

/**
 * Core registration persistence record.
 */
export interface RegistrationRecord {
  id: string;
  eventId: string;
  userId: string;
  status: RegistrationStatus;
  promotedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Student registration item joined with its event summary and 1-based waitlist position.
 */
export interface StudentRegistrationRecord extends RegistrationRecord {
  waitlistPosition: number | null;
  event: {
    id: string;
    title: string;
    category: EventCategory;
    startsAt: Date;
    endsAt: Date;
    location: string;
    capacity: number;
    status: EventStatus;
    cancelledAt: Date | null;
    organizerName: string;
  };
}

/**
 * Participant row rendered in the Organizer participants view.
 */
export interface EventParticipantRecord {
  registrationId: string;
  userId: string;
  fullName: string;
  email: string;
  status: RegistrationStatus;
  waitlistPosition: number | null;
  createdAt: Date;
  promotedAt: Date | null;
}

/**
 * Separated confirmed and FIFO-ordered waitlisted participant lists for an event.
 */
export interface EventParticipantsResult {
  confirmed: EventParticipantRecord[];
  waitlisted: EventParticipantRecord[];
}

/**
 * Data required to persist a new registration record.
 */
export interface CreateRegistrationInput {
  eventId: string;
  userId: string;
  status: Exclude<RegistrationStatus, 'CANCELLED'>;
}

/**
 * Persistence contract for event registrations and FIFO waitlist operations.
 */
export interface IRegistrationsRepository {
  findActiveByEventAndUser(
    eventId: string,
    userId: string,
    tx?: TransactionContext,
  ): Promise<RegistrationRecord | null>;
  countConfirmed(eventId: string, tx?: TransactionContext): Promise<number>;
  create(input: CreateRegistrationInput, tx?: TransactionContext): Promise<RegistrationRecord>;
  markCancelled(
    id: string,
    cancelledAt: Date,
    tx?: TransactionContext,
  ): Promise<RegistrationRecord>;
  findOldestWaitlisted(
    eventId: string,
    limit: number,
    tx?: TransactionContext,
  ): Promise<RegistrationRecord[]>;
  promoteManyToConfirmed(ids: string[], promotedAt: Date, tx?: TransactionContext): Promise<number>;
  getWaitlistPosition(
    eventId: string,
    registration: Pick<RegistrationRecord, 'id' | 'createdAt'>,
    tx?: TransactionContext,
  ): Promise<number>;
  findMyRegistrations(userId: string): Promise<StudentRegistrationRecord[]>;
  findEventParticipants(eventId: string): Promise<EventParticipantsResult>;
}
