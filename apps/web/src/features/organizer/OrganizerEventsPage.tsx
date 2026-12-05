import { EventStatus, type OrganizerEventItemDto } from '@campus-events/shared';
import { CalendarDays, MapPin, Pencil, PlusCircle, Users, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ConfirmActionDialog } from '../../components/events/ConfirmActionDialog';
import {
  EventCategoryBadge,
  OrganizerEventStatusBadge,
} from '../../components/events/EventStatusBadges';
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorAlert,
  LoadingState,
} from '../../components/ui';
import { extractFormApiError } from '../../lib/form-errors';
import { formatPersianDateRange, formatPersianNumber } from '../../lib/format-fa';
import { useDocumentTitle } from '../../lib/use-document-title';
import { useIdempotentKey } from '../../lib/use-idempotent-key';
import { useNotification } from '../../providers/NotificationProvider';
import { useCancelEventMutation, useOrganizerEventsQuery } from './organizer.api';

/**
 * Organizer Dashboard / My Events (`/organizer/events`):
 * - Desktop semantic `<table>` + Mobile stacked cards
 * - Confirmed & waitlisted counts, status badges, Edit / Participants / Cancel actions
 */
export function OrganizerEventsPage() {
  useDocumentTitle('مدیریت رویدادهای من');

  const { toast, announcePolite, announceAssertive } = useNotification();
  const { getKeyForIntent, settleIntent } = useIdempotentKey();

  const eventsQuery = useOrganizerEventsQuery();
  const cancelMutation = useCancelEventMutation();

  const [pendingCancelEvent, setPendingCancelEvent] = useState<OrganizerEventItemDto | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [renderedAtMs] = useState(() => Date.now());

  const items = eventsQuery.data?.items ?? [];

  const totalEventsCount = items.length;
  const activeUpcomingCount = items.filter(
    (item) =>
      item.status === EventStatus.PUBLISHED && new Date(item.startsAt).getTime() > renderedAtMs,
  ).length;
  const totalConfirmedSeats = items.reduce((sum, item) => sum + item.confirmedCount, 0);

  const handleConfirmCancelEvent = async () => {
    if (!pendingCancelEvent) {
      return;
    }

    setCancelError(null);
    const idempotencyKey = getKeyForIntent(`cancel-event:${pendingCancelEvent.id}`);

    try {
      await cancelMutation.mutateAsync({
        eventId: pendingCancelEvent.id,
        idempotencyKey,
      });
      settleIntent();
      const message = `رویداد «${pendingCancelEvent.title}» با موفقیت لغو شد.`;
      setPendingCancelEvent(null);
      toast({
        title: 'رویداد لغو شد',
        description: message,
        variant: 'info',
      });
      announcePolite(message);
    } catch (error) {
      settleIntent(error);
      const parsed = extractFormApiError(error);
      setCancelError(parsed.message);
      announceAssertive(parsed.message);
    }
  };

  return (
    <section aria-labelledby="page-title" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 id="page-title" className="text-2xl font-bold text-[var(--text-primary)]">
            مدیریت رویدادهای من
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            رویدادهای ایجادشده، وضعیت ظرفیت، فهرست شرکت‌کنندگان و ویرایش یا لغو را اینجا مدیریت
            کنید.
          </p>
        </div>

        <Link
          to="/organizer/events/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent-solid)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)]"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>ایجاد رویداد جدید</span>
        </Link>
      </div>

      {/* Summary KPIs */}
      {!eventsQuery.isPending && !eventsQuery.isError ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">کل رویدادهای شما</p>
            <p className="tabular-nums-fa mt-1 text-2xl font-bold text-[var(--text-primary)]">
              {formatPersianNumber(totalEventsCount)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">
              رویدادهای فعال پیش‌رو
            </p>
            <p className="tabular-nums-fa mt-1 text-2xl font-bold text-[var(--status-confirmed)]">
              {formatPersianNumber(activeUpcomingCount)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">
              مجموع ثبت‌نام‌های قطعی
            </p>
            <p className="tabular-nums-fa mt-1 text-2xl font-bold text-[var(--accent-primary)]">
              {formatPersianNumber(totalConfirmedSeats)}
            </p>
          </Card>
        </div>
      ) : null}

      {eventsQuery.isPending ? (
        <LoadingState label="در حال بارگذاری رویدادهای شما..." lines={4} />
      ) : eventsQuery.isError ? (
        <ErrorAlert
          title="خطا در دریافت رویدادها"
          message={
            eventsQuery.error instanceof Error
              ? eventsQuery.error.message
              : 'بارگذاری فهرست رویدادهای شما با خطا مواجه شد.'
          }
          onRetry={() => void eventsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="هنوز رویدادی ایجاد نکرده‌اید"
          description="با ایجاد اولین رویداد دانشگاهی، دانشجویان می‌توانند در آن ثبت‌نام کرده و یا در فهرست انتظار قرار گیرند."
          icon={<CalendarDays className="h-6 w-6" aria-hidden="true" />}
          action={
            <Link
              to="/organizer/events/new"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent-solid)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)]"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>ایجاد اولین رویداد</span>
            </Link>
          }
        />
      ) : (
        <>
          {/* Mobile / Tablet Stacked Cards (< 1024px) */}
          <ul className="space-y-4 lg:hidden">
            {items.map((event) => {
              const isCancelled = event.status === EventStatus.CANCELLED;
              const hasStarted = new Date(event.startsAt).getTime() <= renderedAtMs;

              return (
                <li key={event.id}>
                  <Card>
                    <CardHeader className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <EventCategoryBadge category={event.category} />
                        <OrganizerEventStatusBadge status={event.status} hasStarted={hasStarted} />
                      </div>
                      <CardTitle as="h2" className="text-lg">
                        <Link
                          to={`/events/${event.id}`}
                          className="text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                        >
                          {event.title}
                        </Link>
                      </CardTitle>
                    </CardHeader>

                    <CardContent className="space-y-3 text-xs text-[var(--text-secondary)]">
                      <div className="flex items-start gap-2">
                        <CalendarDays
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                          aria-hidden="true"
                        />
                        <span className="tabular-nums-fa font-medium text-[var(--text-primary)]">
                          {formatPersianDateRange(event.startsAt, event.endsAt)}
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                          aria-hidden="true"
                        />
                        <span>{event.location}</span>
                      </div>
                      <div className="flex flex-wrap gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3">
                        <span className="tabular-nums-fa font-semibold text-[var(--text-primary)]">
                          قطعی: {formatPersianNumber(event.confirmedCount)} از{' '}
                          {formatPersianNumber(event.capacity)}
                        </span>
                        <span className="tabular-nums-fa font-semibold text-[var(--status-waitlisted)]">
                          فهرست انتظار: {formatPersianNumber(event.waitlistedCount)} نفر
                        </span>
                      </div>
                    </CardContent>

                    <CardFooter className="flex flex-wrap gap-2">
                      <Link
                        to={`/organizer/events/${event.id}/participants`}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-solid)] px-3 py-2 text-xs font-semibold text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)]"
                      >
                        <Users className="h-4 w-4" aria-hidden="true" />
                        <span>شرکت‌کنندگان</span>
                      </Link>
                      {!isCancelled ? (
                        <>
                          <Link
                            to={`/organizer/events/${event.id}/edit`}
                            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-control)] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                            <span>ویرایش</span>
                          </Link>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => {
                              setCancelError(null);
                              setPendingCancelEvent(event);
                            }}
                            startIcon={<XCircle className="h-4 w-4" aria-hidden="true" />}
                          >
                            لغو رویداد
                          </Button>
                        </>
                      ) : null}
                    </CardFooter>
                  </Card>
                </li>
              );
            })}
          </ul>

          {/* Desktop Semantic Table (1024px+) */}
          <div className="hidden overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-xs lg:block">
            <table className="w-full border-collapse text-start text-sm">
              <caption className="sr-only">فهرست رویدادهای ایجادشده توسط شما</caption>
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs font-bold text-[var(--text-secondary)]">
                <tr>
                  <th scope="col" className="px-4 py-3.5 text-start">
                    عنوان و دسته‌بندی
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-start">
                    زمان و مکان
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-start">
                    ظرفیت و انتظار
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-start">
                    وضعیت
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-end">
                    عملیات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {items.map((event) => {
                  const isCancelled = event.status === EventStatus.CANCELLED;
                  const hasStarted = new Date(event.startsAt).getTime() <= renderedAtMs;

                  return (
                    <tr key={event.id} className="hover:bg-[var(--surface-muted)]/50">
                      <td className="px-4 py-4 align-top">
                        <div className="space-y-1.5">
                          <Link
                            to={`/events/${event.id}`}
                            className="block font-bold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                          >
                            {event.title}
                          </Link>
                          <EventCategoryBadge category={event.category} />
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top text-xs text-[var(--text-secondary)]">
                        <p className="tabular-nums-fa font-semibold text-[var(--text-primary)]">
                          {formatPersianDateRange(event.startsAt, event.endsAt)}
                        </p>
                        <p className="mt-1">{event.location}</p>
                      </td>

                      <td className="px-4 py-4 align-top text-xs">
                        <p className="tabular-nums-fa font-bold text-[var(--text-primary)]">
                          {formatPersianNumber(event.confirmedCount)} از{' '}
                          {formatPersianNumber(event.capacity)} قطعی
                        </p>
                        <p className="tabular-nums-fa mt-1 text-[var(--status-waitlisted)]">
                          {formatPersianNumber(event.waitlistedCount)} نفر در فهرست انتظار
                        </p>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <OrganizerEventStatusBadge status={event.status} hasStarted={hasStarted} />
                      </td>

                      <td className="px-4 py-4 align-top">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Link
                            to={`/organizer/events/${event.id}/participants`}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--accent-solid)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)]"
                          >
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>شرکت‌کنندگان</span>
                          </Link>
                          {!isCancelled ? (
                            <>
                              <Link
                                to={`/organizer/events/${event.id}/edit`}
                                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-control)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>ویرایش</span>
                              </Link>
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => {
                                  setCancelError(null);
                                  setPendingCancelEvent(event);
                                }}
                                startIcon={<XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                              >
                                لغو رویداد
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ConfirmActionDialog
        open={pendingCancelEvent !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingCancelEvent(null);
          }
        }}
        title="تأیید لغو رویداد"
        description={
          pendingCancelEvent
            ? `آیا از لغو رویداد «${pendingCancelEvent.title}» مطمئن هستید؟ پس از لغو، رویداد از فهرست عمومی حذف می‌شود و وضعیت «لغوشده» برای دانشجویان ثبت‌نام‌شده نمایش داده خواهد شد.`
            : ''
        }
        confirmLabel="بله، رویداد لغو شود"
        cancelLabel="انصراف"
        confirmVariant="danger"
        loading={cancelMutation.isPending}
        loadingText="در حال لغو رویداد..."
        errorMessage={cancelError}
        onConfirm={() => void handleConfirmCancelEvent()}
      />
    </section>
  );
}
