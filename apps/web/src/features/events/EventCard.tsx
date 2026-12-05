import type { PublicEventItemDto } from '@campus-events/shared';
import { ArrowLeft, CalendarDays, MapPin, User } from 'lucide-react';
import { Link } from 'react-router';
import {
  CapacitySummary,
  EventCategoryBadge,
  RegistrationStatusBadge,
} from '../../components/events/EventStatusBadges';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '../../components/ui';
import { formatPersianDateRange } from '../../lib/format-fa';

export interface EventCardProps {
  event: PublicEventItemDto;
}

/**
 * Responsive catalog card displaying category, Persian date/time, location,
 * server-authoritative capacity status, and the user's current registration badge.
 */
export function EventCard({ event }: EventCardProps) {
  return (
    <Card className="flex h-full flex-col justify-between transition-shadow hover:shadow-md">
      <div>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <EventCategoryBadge category={event.category} />
            {event.myRegistration ? (
              <RegistrationStatusBadge
                status={event.myRegistration.status}
                waitlistPosition={event.myRegistration.waitlistPosition}
              />
            ) : null}
          </div>

          <CardTitle as="h2" className="text-lg leading-snug">
            <Link
              to={`/events/${event.id}`}
              className="rounded-md text-[var(--text-primary)] transition-colors hover:text-[var(--accent-primary)] focus-visible:outline-2"
            >
              {event.title}
            </Link>
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          <p className="line-clamp-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            {event.description}
          </p>

          <ul className="space-y-2 text-xs text-[var(--text-secondary)]">
            <li className="flex items-start gap-2">
              <CalendarDays
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span className="tabular-nums-fa min-w-0 font-medium text-[var(--text-primary)]">
                <span className="sr-only">زمان برگزاری: </span>
                {formatPersianDateRange(event.startsAt, event.endsAt)}
              </span>
            </li>

            <li className="flex items-start gap-2">
              <MapPin
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span className="min-w-0 truncate">
                <span className="sr-only">مکان برگزاری: </span>
                {event.location}
              </span>
            </li>

            <li className="flex items-start gap-2">
              <User
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span className="min-w-0 truncate">برگزارکننده: {event.organizerName}</span>
            </li>
          </ul>

          <CapacitySummary
            capacity={event.capacity}
            confirmedCount={event.confirmedCount}
            remainingCapacity={event.remainingCapacity}
          />
        </CardContent>
      </div>

      <CardFooter>
        <Link
          to={`/events/${event.id}`}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-solid)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] transition-colors hover:bg-[var(--accent-solid-hover)]"
        >
          <span>
            {event.myRegistration
              ? 'مشاهده وضعیت ثبت‌نام'
              : event.remainingCapacity > 0
                ? 'مشاهده جزئیات و ثبت‌نام'
                : 'مشاهده جزئیات (فهرست انتظار)'}
          </span>
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      </CardFooter>
    </Card>
  );
}
