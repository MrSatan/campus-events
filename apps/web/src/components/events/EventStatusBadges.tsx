import {
  EVENT_CATEGORY_LABELS_FA,
  EventStatus,
  RegistrationStatus,
  type EventCategory,
  type EventRegistrationStateDto,
} from '@campus-events/shared';
import { CalendarCheck2, Tag } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatPersianNumber } from '../../lib/format-fa';
import { Badge } from '../ui';

/**
 * Multi-modal category badge with tag icon and Persian category label.
 */
export function EventCategoryBadge({ category }: { category: EventCategory }) {
  return (
    <Badge variant="info" icon={<Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>
      {EVENT_CATEGORY_LABELS_FA[category]}
    </Badge>
  );
}

/**
 * Multi-modal registration status badge showing exact server status (`CONFIRMED`, `WAITLISTED` #N, or `CANCELLED`).
 */
export function RegistrationStatusBadge({
  status,
  waitlistPosition,
}: {
  status: RegistrationStatus;
  waitlistPosition: number | null;
}) {
  if (status === RegistrationStatus.CONFIRMED) {
    return <Badge variant="confirmed">ثبت‌نام قطعی</Badge>;
  }

  if (status === RegistrationStatus.WAITLISTED) {
    const positionLabel =
      waitlistPosition !== null
        ? `فهرست انتظار — نفر ${formatPersianNumber(waitlistPosition)}`
        : 'فهرست انتظار';
    return <Badge variant="waitlisted">{positionLabel}</Badge>;
  }

  return <Badge variant="cancelled">لغوشده</Badge>;
}

/**
 * Resolves the exact server-backed status badge for an Event Detail view:
 * «رویداد لغوشده», «رویداد آغاز شده است», «ثبت‌نام قطعی», «فهرست انتظار — نفر X», or «ثبت‌نام نشده».
 */
export function EventDetailStatusBadge({
  eventStatus,
  hasStarted,
  myRegistration,
}: {
  eventStatus: EventStatus;
  hasStarted: boolean;
  myRegistration: EventRegistrationStateDto | null;
}) {
  if (eventStatus === EventStatus.CANCELLED) {
    return <Badge variant="cancelled">رویداد لغوشده</Badge>;
  }

  if (hasStarted) {
    return <Badge variant="started">رویداد آغاز شده است</Badge>;
  }

  if (myRegistration) {
    return (
      <RegistrationStatusBadge
        status={myRegistration.status}
        waitlistPosition={myRegistration.waitlistPosition}
      />
    );
  }

  return <Badge variant="neutral">ثبت‌نام نشده</Badge>;
}

/**
 * Organizer lifecycle status badge for event lists and detail headers.
 */
export function OrganizerEventStatusBadge({
  status,
  hasStarted,
}: {
  status: EventStatus;
  hasStarted: boolean;
}) {
  if (status === EventStatus.CANCELLED) {
    return <Badge variant="cancelled">رویداد لغوشده</Badge>;
  }

  if (hasStarted) {
    return <Badge variant="started">رویداد آغاز شده است</Badge>;
  }

  return (
    <Badge
      variant="confirmed"
      icon={<CalendarCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
    >
      منتشرشده و فعال
    </Badge>
  );
}

/**
 * Displays remaining seat availability or full/waitlist warning based solely on server counts.
 */
export function CapacitySummary({
  capacity,
  confirmedCount,
  remainingCapacity,
  showProgressBar = true,
}: {
  capacity: number;
  confirmedCount: number;
  remainingCapacity: number;
  showProgressBar?: boolean;
}) {
  const safeCapacity = Math.max(1, capacity);
  const ratio = Math.min(100, Math.round((confirmedCount / safeCapacity) * 100));
  const isFull = remainingCapacity <= 0;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        {isFull ? (
          <Badge variant="full">تکمیل ظرفیت — ثبت‌نام در فهرست انتظار</Badge>
        ) : (
          <span className="tabular-nums-fa font-semibold text-[var(--text-primary)]">
            ظرفیت باقی‌مانده: {formatPersianNumber(remainingCapacity)} از{' '}
            {formatPersianNumber(capacity)}
          </span>
        )}
        <span className="tabular-nums-fa text-[var(--text-secondary)]">
          {formatPersianNumber(confirmedCount)} ثبت‌نام قطعی
        </span>
      </div>

      {showProgressBar ? (
        <div
          aria-hidden="true"
          className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]"
        >
          <div
            className={cn(
              'h-full rounded-full transition-all',
              isFull ? 'bg-[var(--status-waitlisted)]' : 'bg-[var(--accent-solid)]',
            )}
            style={{ width: `${ratio}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}
