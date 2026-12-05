import { z } from 'zod';

/**
 * Single user role assigned to every account (each user holds exactly one role).
 */
export const Role = {
  STUDENT: 'STUDENT',
  ORGANIZER: 'ORGANIZER',
  ADMIN: 'ADMIN',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export const ROLE_VALUES = [Role.STUDENT, Role.ORGANIZER, Role.ADMIN] as const;

export const roleSchema = z.enum(ROLE_VALUES, {
  error: 'نقش کاربری انتخاب‌شده معتبر نیست.',
});

export const ROLE_LABELS_FA: Record<Role, string> = {
  [Role.STUDENT]: 'دانشجو',
  [Role.ORGANIZER]: 'برگزارکننده',
  [Role.ADMIN]: 'مدیر سامانه',
};

/**
 * Supported academic event categories.
 */
export const EventCategory = {
  WORKSHOP: 'WORKSHOP',
  SEMINAR: 'SEMINAR',
  COMPETITION: 'COMPETITION',
  SCIENTIFIC_VISIT: 'SCIENTIFIC_VISIT',
  OTHER: 'OTHER',
} as const;

export type EventCategory = (typeof EventCategory)[keyof typeof EventCategory];

export const EVENT_CATEGORY_VALUES = [
  EventCategory.WORKSHOP,
  EventCategory.SEMINAR,
  EventCategory.COMPETITION,
  EventCategory.SCIENTIFIC_VISIT,
  EventCategory.OTHER,
] as const;

export const eventCategorySchema = z.enum(EVENT_CATEGORY_VALUES, {
  error: 'دسته‌بندی رویداد معتبر نیست.',
});

export const EVENT_CATEGORY_LABELS_FA: Record<EventCategory, string> = {
  [EventCategory.WORKSHOP]: 'کارگاه',
  [EventCategory.SEMINAR]: 'سمینار',
  [EventCategory.COMPETITION]: 'مسابقه',
  [EventCategory.SCIENTIFIC_VISIT]: 'بازدید علمی',
  [EventCategory.OTHER]: 'سایر موارد',
};

/**
 * Lifecycle state of a Campus Event.
 */
export const EventStatus = {
  PUBLISHED: 'PUBLISHED',
  CANCELLED: 'CANCELLED',
} as const;

export type EventStatus = (typeof EventStatus)[keyof typeof EventStatus];

export const EVENT_STATUS_VALUES = [EventStatus.PUBLISHED, EventStatus.CANCELLED] as const;

export const eventStatusSchema = z.enum(EVENT_STATUS_VALUES, {
  error: 'وضعیت رویداد معتبر نیست.',
});

export const EVENT_STATUS_LABELS_FA: Record<EventStatus, string> = {
  [EventStatus.PUBLISHED]: 'منتشرشده',
  [EventStatus.CANCELLED]: 'لغوشده',
};

/**
 * Student registration status for an event.
 */
export const RegistrationStatus = {
  CONFIRMED: 'CONFIRMED',
  WAITLISTED: 'WAITLISTED',
  CANCELLED: 'CANCELLED',
} as const;

export type RegistrationStatus = (typeof RegistrationStatus)[keyof typeof RegistrationStatus];

export const REGISTRATION_STATUS_VALUES = [
  RegistrationStatus.CONFIRMED,
  RegistrationStatus.WAITLISTED,
  RegistrationStatus.CANCELLED,
] as const;

export const registrationStatusSchema = z.enum(REGISTRATION_STATUS_VALUES, {
  error: 'وضعیت ثبت‌نام معتبر نیست.',
});

export const REGISTRATION_STATUS_LABELS_FA: Record<RegistrationStatus, string> = {
  [RegistrationStatus.CONFIRMED]: 'ثبت‌نام قطعی',
  [RegistrationStatus.WAITLISTED]: 'فهرست انتظار',
  [RegistrationStatus.CANCELLED]: 'لغوشده',
};
