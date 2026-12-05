import { describe, expect, it } from 'vitest';
import {
  EventCategory,
  Role,
  createEventSchema,
  eventIdParamSchema,
  idempotencyKeySchema,
  listEventsQuerySchema,
  registerSchema,
  registrationEventParamSchema,
  updateEventSchema,
  updateUserRoleSchema,
} from '../index.js';

describe('@campus-events/shared schemas', () => {
  it('normalizes email and rejects weak passwords on registerSchema', () => {
    const valid = registerSchema.safeParse({
      fullName: '  آرش محمدی  ',
      email: ' Student1@Campus.Local ',
      password: 'Student@1234',
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.fullName).toBe('آرش محمدی');
      expect(valid.data.email).toBe('student1@campus.local');
    }

    const shortPw = registerSchema.safeParse({
      fullName: 'آرش',
      email: 'bad-email',
      password: '123',
    });
    expect(shortPw.success).toBe(false);
  });

  it('rejects event when endsAt is not after startsAt or capacity is below 1', () => {
    const invalidTime = createEventSchema.safeParse({
      title: 'کارگاه معماری نرم‌افزار',
      description: 'بررسی اصول SOLID و طراحی ماژولار در بک‌اند',
      category: EventCategory.WORKSHOP,
      startsAt: '2026-12-10T10:00:00.000Z',
      endsAt: '2026-12-10T09:00:00.000Z',
      location: 'تالار خوارزمی',
      capacity: 25,
    });
    expect(invalidTime.success).toBe(false);

    const zeroCap = createEventSchema.safeParse({
      title: 'کارگاه معماری نرم‌افزار',
      description: 'بررسی اصول SOLID و طراحی ماژولار در بک‌اند',
      category: EventCategory.WORKSHOP,
      startsAt: '2026-12-10T10:00:00+03:30',
      endsAt: '2026-12-10T12:00:00+03:30',
      location: 'تالار خوارزمی',
      capacity: 0,
    });
    expect(zeroCap.success).toBe(false);

    const valid = createEventSchema.safeParse({
      title: 'کارگاه معماری نرم‌افزار',
      description: 'بررسی اصول SOLID و طراحی ماژولار در بک‌اند',
      category: EventCategory.WORKSHOP,
      startsAt: '2026-12-10T10:00:00+03:30',
      endsAt: '2026-12-10T12:00:00+03:30',
      location: 'تالار خوارزمی',
      capacity: '30',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.capacity).toBe(30);
    }
  });

  it('applies pagination defaults on listEventsQuerySchema and validates admin role updates', () => {
    const query = listEventsQuerySchema.parse({});
    expect(query.page).toBe(1);
    expect(query.limit).toBe(12);

    expect(updateUserRoleSchema.safeParse({ role: Role.ORGANIZER }).success).toBe(true);
    expect(updateUserRoleSchema.safeParse({ role: 'SUPER_USER' }).success).toBe(false);
    expect(
      updateEventSchema.safeParse({
        startsAt: '2026-12-10T12:00:00.000Z',
        endsAt: '2026-12-10T10:00:00.000Z',
      }).success,
    ).toBe(false);
    expect(eventIdParamSchema.safeParse({ id: 'not-a-uuid' }).success).toBe(false);
    expect(registrationEventParamSchema.safeParse({ id: 'not-a-uuid' }).success).toBe(false);
    expect(idempotencyKeySchema.safeParse('short').success).toBe(false);
  });
});
