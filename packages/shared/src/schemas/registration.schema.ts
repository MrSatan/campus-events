import { z } from 'zod';
import type { EventCategory, EventStatus, RegistrationStatus } from '../enums/domain-enums.js';

/**
 * Route parameter schema for event registration operations.
 */
export const registrationEventParamSchema = z.object({
  id: z.uuid({ error: 'شناسه رویداد معتبر نیست.' }),
});

/**
 * Validates the optional/required `Idempotency-Key` request header.
 */
export const idempotencyKeySchema = z
  .string({ error: 'کلید یکتایی (Idempotency-Key) الزامی است.' })
  .trim()
  .min(16, { error: 'کلید یکتایی باید حداقل ۱۶ کاراکتر باشد.' })
  .max(64, { error: 'کلید یکتایی نباید بیشتر از ۶۴ کاراکتر باشد.' });

export type RegistrationEventParamDto = z.infer<typeof registrationEventParamSchema>;

/**
 * Summary of the authenticated student's registration on an event.
 */
export interface RegistrationSummaryDto {
  id: string;
  eventId: string;
  status: RegistrationStatus;
  waitlistPosition: number | null;
  createdAt: string;
  promotedAt: string | null;
  cancelledAt: string | null;
}

/**
 * Event summary embedded inside `GET /api/registrations/me` entries.
 */
export interface StudentRegistrationEventDto {
  id: string;
  title: string;
  category: EventCategory;
  startsAt: string;
  endsAt: string;
  location: string;
  capacity: number;
  status: EventStatus;
  cancelledAt: string | null;
  organizerName: string;
}

/**
 * Single item in the student's `My Events` response (`GET /api/registrations/me`).
 */
export interface StudentRegistrationItemDto extends RegistrationSummaryDto {
  event: StudentRegistrationEventDto;
}

/**
 * Response returned by `GET /api/registrations/me`.
 */
export interface StudentRegistrationsListResponseDto {
  items: StudentRegistrationItemDto[];
}

/**
 * Single participant entry in an event's confirmed or waitlisted roster.
 */
export interface EventParticipantDto {
  registrationId: string;
  userId: string;
  fullName: string;
  email: string;
  status: RegistrationStatus;
  waitlistPosition: number | null;
  createdAt: string;
  promotedAt: string | null;
}

/**
 * Response returned by `GET /api/events/:id/participants`.
 */
export interface EventParticipantsResponseDto {
  confirmed: EventParticipantDto[];
  waitlisted: EventParticipantDto[];
}
