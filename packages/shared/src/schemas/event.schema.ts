import { z } from 'zod';
import {
  eventCategorySchema,
  type EventCategory,
  type EventStatus,
  type RegistrationStatus,
} from '../enums/domain-enums.js';
import type { PaginationMetaDto } from './admin.schema.js';

const isoDatetimeSchema = z.iso.datetime({
  offset: true,
  error: 'فرمت تاریخ و زمان باید ISO 8601 معتبر باشد.',
});

const eventFieldsSchema = z.object({
  title: z
    .string({ error: 'عنوان رویداد الزامی است.' })
    .trim()
    .min(3, { error: 'عنوان رویداد باید حداقل ۳ کاراکتر باشد.' })
    .max(140, { error: 'عنوان رویداد نمی‌تواند بیشتر از ۱۴۰ کاراکتر باشد.' }),
  description: z
    .string({ error: 'توضیحات رویداد الزامی است.' })
    .trim()
    .min(10, { error: 'توضیحات رویداد باید حداقل ۱۰ کاراکتر باشد.' })
    .max(4000, { error: 'توضیحات رویداد نمی‌تواند بیشتر از ۴۰۰۰ کاراکتر باشد.' }),
  category: eventCategorySchema,
  startsAt: isoDatetimeSchema,
  endsAt: isoDatetimeSchema,
  location: z
    .string({ error: 'مکان برگزاری الزامی است.' })
    .trim()
    .min(2, { error: 'مکان برگزاری باید حداقل ۲ کاراکتر باشد.' })
    .max(200, { error: 'مکان برگزاری نمی‌تواند بیشتر از ۲۰۰ کاراکتر باشد.' }),
  capacity: z.coerce
    .number({ error: 'ظرفیت باید عدد صحیح باشد.' })
    .int({ error: 'ظرفیت باید عدد صحیح باشد.' })
    .min(1, { error: 'ظرفیت رویداد باید حداقل ۱ نفر باشد.' })
    .max(10000, { error: 'ظرفیت رویداد نمی‌تواند بیشتر از ۱۰۰۰۰ نفر باشد.' }),
});

/**
 * Payload schema for creating a new event (`POST /api/events`).
 */
export const createEventSchema = eventFieldsSchema.refine(
  (data) => new Date(data.endsAt).getTime() > new Date(data.startsAt).getTime(),
  {
    path: ['endsAt'],
    error: 'زمان پایان رویداد باید بعد از زمان شروع باشد.',
  },
);

/**
 * Payload schema for updating an existing event (`PATCH /api/events/:id`).
 */
export const updateEventSchema = eventFieldsSchema.partial().refine(
  (data) => {
    if (data.startsAt !== undefined && data.endsAt !== undefined) {
      return new Date(data.endsAt).getTime() > new Date(data.startsAt).getTime();
    }
    return true;
  },
  {
    path: ['endsAt'],
    error: 'زمان پایان رویداد باید بعد از زمان شروع باشد.',
  },
);

/**
 * Query parameter schema for public event catalog (`GET /api/events`).
 */
export const listEventsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: eventCategorySchema.optional(),
  page: z.coerce.number().int().min(1, { error: 'شماره صفحه باید حداقل ۱ باشد.' }).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, { error: 'تعداد در هر صفحه باید حداقل ۱ باشد.' })
    .max(50, { error: 'حداکثر تعداد در هر صفحه ۵۰ مورد است.' })
    .default(12),
});

/**
 * Route parameter schema validating event UUIDs.
 */
export const eventIdParamSchema = z.object({
  id: z.uuid({ error: 'شناسه رویداد معتبر نیست.' }),
});

export type CreateEventDto = z.infer<typeof createEventSchema>;
export type UpdateEventDto = z.infer<typeof updateEventSchema>;
export type ListEventsQueryDto = z.infer<typeof listEventsQuerySchema>;
export type EventIdParamDto = z.infer<typeof eventIdParamSchema>;

/**
 * Core event payload returned by create, edit, and cancel endpoints.
 */
export interface EventDto {
  id: string;
  organizerId: string;
  title: string;
  description: string;
  category: EventCategory;
  startsAt: string;
  endsAt: string;
  location: string;
  capacity: number;
  status: EventStatus;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Authenticated student's active registration overlay on an event.
 */
export interface EventRegistrationStateDto {
  id: string;
  status: RegistrationStatus;
  waitlistPosition: number | null;
}

/**
 * Public event catalog item and event detail payload.
 */
export interface PublicEventItemDto extends EventDto {
  organizerName: string;
  confirmedCount: number;
  remainingCapacity: number;
  myRegistration: EventRegistrationStateDto | null;
}

/**
 * Paginated public upcoming events response returned by `GET /api/events`.
 */
export interface PublicEventsListResponseDto {
  items: PublicEventItemDto[];
  meta: PaginationMetaDto;
}

/**
 * Organizer-owned event item returned by `GET /api/events/mine`.
 */
export interface OrganizerEventItemDto extends EventDto {
  confirmedCount: number;
  waitlistedCount: number;
  remainingCapacity: number;
}

/**
 * Organizer `My Events` response returned by `GET /api/events/mine`.
 */
export interface OrganizerEventsListResponseDto {
  items: OrganizerEventItemDto[];
}
