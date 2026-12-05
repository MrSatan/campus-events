import { z } from 'zod';
import type { RegistrationStatus } from '../enums/domain-enums.js';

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
