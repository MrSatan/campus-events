import { EventStatus, RegistrationStatus, type EventParticipantDto } from '@campus-events/shared';
import { ArrowRight, CheckCircle2, Clock, Mail, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  EventCategoryBadge,
  OrganizerEventStatusBadge,
} from '../../components/events/EventStatusBadges';
import {
  Badge,
  Card,
  EmptyState,
  ErrorAlert,
  LoadingState,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../components/ui';
import { formatPersianDateTime, formatPersianNumber } from '../../lib/format-fa';
import { useDocumentTitle } from '../../lib/use-document-title';
import { useEventDetailQuery } from '../events/events.api';
import { useEventParticipantsQuery } from './organizer.api';

function ParticipantRosterList({
  participants,
  emptyTitle,
  emptyDescription,
  isWaitlist,
}: {
  participants: EventParticipantDto[];
  emptyTitle: string;
  emptyDescription: string;
  isWaitlist: boolean;
}) {
  if (participants.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        icon={<Users className="h-6 w-6" aria-hidden="true" />}
      />
    );
  }

  return (
    <>
      {/* Mobile / Tablet Stacked Cards (< 1024px) */}
      <ul className="space-y-3 lg:hidden">
        {participants.map((participant, index) => {
          const orderNum = isWaitlist ? (participant.waitlistPosition ?? index + 1) : index + 1;

          return (
            <li key={participant.registrationId}>
              <Card className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <p className="font-bold text-[var(--text-primary)]">
                      <span className="tabular-nums-fa me-2 text-xs text-[var(--text-secondary)]">
                        #{formatPersianNumber(orderNum)}
                      </span>
                      {participant.fullName}
                    </p>
                    <p
                      className="flex items-center gap-1.5 truncate text-xs text-[var(--text-secondary)]"
                      dir="ltr"
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{participant.email}</span>
                    </p>
                  </div>

                  {participant.status === RegistrationStatus.CONFIRMED ? (
                    <Badge variant="confirmed">
                      {participant.promotedAt ? 'قطعی (ارتقایافته)' : 'ثبت‌نام قطعی'}
                    </Badge>
                  ) : (
                    <Badge variant="waitlisted">نفر {formatPersianNumber(orderNum)} انتظار</Badge>
                  )}
                </div>

                <p className="tabular-nums-fa mt-3 text-xs text-[var(--text-secondary)]">
                  زمان ثبت‌نام: {formatPersianDateTime(participant.createdAt)}
                </p>
              </Card>
            </li>
          );
        })}
      </ul>

      {/* Desktop Semantic Table (1024px+) */}
      <div className="hidden overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-xs lg:block">
        <table className="w-full border-collapse text-start text-sm">
          <caption className="sr-only">
            {isWaitlist
              ? 'فهرست دانشجویان در انتظار به ترتیب ثبت‌نام'
              : 'فهرست شرکت‌کنندگان قطعی رویداد'}
          </caption>
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs font-bold text-[var(--text-secondary)]">
            <tr>
              <th scope="col" className="px-4 py-3.5 text-start">
                {isWaitlist ? 'نوبت انتظار' : 'ردیف'}
              </th>
              <th scope="col" className="px-4 py-3.5 text-start">
                نام و نام خانوادگی
              </th>
              <th scope="col" className="px-4 py-3.5 text-start">
                ایمیل دانشگاهی
              </th>
              <th scope="col" className="px-4 py-3.5 text-start">
                زمان ثبت‌نام
              </th>
              <th scope="col" className="px-4 py-3.5 text-start">
                وضعیت
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {participants.map((participant, index) => {
              const orderNum = isWaitlist ? (participant.waitlistPosition ?? index + 1) : index + 1;

              return (
                <tr key={participant.registrationId} className="hover:bg-[var(--surface-muted)]/50">
                  <td className="tabular-nums-fa px-4 py-3.5 font-bold text-[var(--text-primary)]">
                    {formatPersianNumber(orderNum)}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-[var(--text-primary)]">
                    {participant.fullName}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                    <span dir="ltr">{participant.email}</span>
                  </td>
                  <td className="tabular-nums-fa px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                    {formatPersianDateTime(participant.createdAt)}
                  </td>
                  <td className="px-4 py-3.5">
                    {participant.status === RegistrationStatus.CONFIRMED ? (
                      <Badge variant="confirmed">
                        {participant.promotedAt ? 'ثبت‌نام قطعی (ارتقایافته)' : 'ثبت‌نام قطعی'}
                      </Badge>
                    ) : (
                      <Badge variant="waitlisted">
                        فهرست انتظار (نفر {formatPersianNumber(orderNum)})
                      </Badge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

/**
 * Organizer Participants View (`/organizer/events/:id/participants`):
 * - Accessible Radix Tabs separating Confirmed participants and FIFO Waitlist
 * - Desktop semantic `<table>` and Mobile stacked accessible cards
 */
export function EventParticipantsPage() {
  const { id } = useParams<{ id: string }>();
  const [renderedAtMs] = useState(() => Date.now());

  const detailQuery = useEventDetailQuery(id);
  const participantsQuery = useEventParticipantsQuery(id);

  const event = detailQuery.data;
  useDocumentTitle(event ? `شرکت‌کنندگان: ${event.title}` : 'فهرست شرکت‌کنندگان');

  if (detailQuery.isPending || participantsQuery.isPending) {
    return (
      <section aria-labelledby="page-title" className="space-y-4">
        <h1 id="page-title" className="sr-only">
          فهرست شرکت‌کنندگان رویداد
        </h1>
        <LoadingState label="در حال بارگذاری فهرست شرکت‌کنندگان..." lines={5} />
      </section>
    );
  }

  if (participantsQuery.isError || detailQuery.isError || !participantsQuery.data) {
    const err = participantsQuery.error ?? detailQuery.error;
    return (
      <section aria-labelledby="page-title" className="space-y-4">
        <h1 id="page-title" className="text-xl font-bold text-[var(--text-primary)]">
          فهرست شرکت‌کنندگان رویداد
        </h1>
        <ErrorAlert
          title="خطا در دریافت شرکت‌کنندگان"
          message={err instanceof Error ? err.message : 'امکان مشاهده شرکت‌کنندگان وجود ندارد.'}
          onRetry={() => {
            void detailQuery.refetch();
            void participantsQuery.refetch();
          }}
        />
        <Link
          to="/organizer/events"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-control)] bg-[var(--surface-card)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>بازگشت به مدیریت رویدادها</span>
        </Link>
      </section>
    );
  }

  const { confirmed, waitlisted } = participantsQuery.data;

  return (
    <section aria-labelledby="page-title" className="space-y-6">
      <div>
        <Link
          to="/organizer/events"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 py-1 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>بازگشت به مدیریت رویدادها</span>
        </Link>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            {event ? (
              <div className="flex flex-wrap items-center gap-2">
                <EventCategoryBadge category={event.category} />
                <OrganizerEventStatusBadge
                  status={event.status}
                  hasStarted={
                    event.status === EventStatus.PUBLISHED &&
                    new Date(event.startsAt).getTime() <= renderedAtMs
                  }
                />
              </div>
            ) : null}

            <h1
              id="page-title"
              className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl"
            >
              {event ? `شرکت‌کنندگان: ${event.title}` : 'فهرست شرکت‌کنندگان رویداد'}
            </h1>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-xl border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-4 py-2 text-xs">
              <p className="text-[var(--text-secondary)]">قطعی</p>
              <p className="tabular-nums-fa text-base font-bold text-[var(--status-confirmed)]">
                {formatPersianNumber(confirmed.length)}
                {event ? ` / ${formatPersianNumber(event.capacity)}` : ''}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--status-waitlisted-border)] bg-[var(--status-waitlisted-bg)] px-4 py-2 text-xs">
              <p className="text-[var(--text-secondary)]">فهرست انتظار</p>
              <p className="tabular-nums-fa text-base font-bold text-[var(--status-waitlisted)]">
                {formatPersianNumber(waitlisted.length)} نفر
              </p>
            </div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="confirmed">
        <TabsList>
          <TabsTrigger value="confirmed" className="tabular-nums-fa">
            <CheckCircle2 className="h-4 w-4 text-[var(--status-confirmed)]" aria-hidden="true" />
            <span>شرکت‌کنندگان قطعی ({formatPersianNumber(confirmed.length)})</span>
          </TabsTrigger>
          <TabsTrigger value="waitlisted" className="tabular-nums-fa">
            <Clock className="h-4 w-4 text-[var(--status-waitlisted)]" aria-hidden="true" />
            <span>فهرست انتظار به ترتیب ثبت‌نام ({formatPersianNumber(waitlisted.length)})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="confirmed">
          <ParticipantRosterList
            participants={confirmed}
            isWaitlist={false}
            emptyTitle="هنوز شرکت‌کننده قطعی ثبت نشده است"
            emptyDescription="دانشجویان پس از ثبت‌نام قطعی در این فهرست نمایش داده می‌شوند."
          />
        </TabsContent>

        <TabsContent value="waitlisted">
          <ParticipantRosterList
            participants={waitlisted}
            isWaitlist
            emptyTitle="فهرست انتظار خالی است"
            emptyDescription="در صورت تکمیل ظرفیت، متقاضیان جدید به ترتیب ثبت‌نام در این صف قرار می‌گیرند."
          />
        </TabsContent>
      </Tabs>
    </section>
  );
}
