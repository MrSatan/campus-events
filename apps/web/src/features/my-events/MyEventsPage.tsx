import {
  EventStatus,
  RegistrationStatus,
  type StudentRegistrationItemDto,
} from '@campus-events/shared';
import {
  ArrowLeft,
  BookmarkCheck,
  CalendarDays,
  MapPin,
  Sparkles,
  User,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ConfirmActionDialog } from '../../components/events/ConfirmActionDialog';
import {
  EventCategoryBadge,
  RegistrationStatusBadge,
} from '../../components/events/EventStatusBadges';
import {
  Badge,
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
import { formatPersianDateRange } from '../../lib/format-fa';
import { useDocumentTitle } from '../../lib/use-document-title';
import { useIdempotentKey } from '../../lib/use-idempotent-key';
import { useNotification } from '../../providers/NotificationProvider';
import { useCancelRegistrationMutation, useMyRegistrationsQuery } from '../events/events.api';

/**
 * Student `My Events` (`/my-events`):
 * - Displays all active registrations (Confirmed, Waitlisted #N, Promoted)
 * - Explicitly preserves R7 cancelled events with «لغوشده» badge + icon + visual explanation
 */
export function MyEventsPage() {
  useDocumentTitle('رویدادهای من');

  const { toast, announcePolite, announceAssertive } = useNotification();
  const { getKeyForIntent, settleIntent } = useIdempotentKey();

  const myEventsQuery = useMyRegistrationsQuery();
  const cancelMutation = useCancelRegistrationMutation();

  const [pendingCancelItem, setPendingCancelItem] = useState<StudentRegistrationItemDto | null>(
    null,
  );
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [renderedAtMs] = useState(() => Date.now());

  const items = myEventsQuery.data?.items ?? [];

  const handleConfirmCancel = async () => {
    if (!pendingCancelItem) {
      return;
    }

    setCancelError(null);
    const idempotencyKey = getKeyForIntent(`cancel:${pendingCancelItem.event.id}`);

    try {
      await cancelMutation.mutateAsync({
        eventId: pendingCancelItem.event.id,
        idempotencyKey,
      });
      settleIntent();
      const message = `ثبت‌نام شما در رویداد «${pendingCancelItem.event.title}» لغو شد.`;
      setPendingCancelItem(null);
      toast({
        title: 'لغو ثبت‌نام انجام شد',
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
            رویدادهای من
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            وضعیت ثبت‌نام‌های قطعی، جایگاه شما در فهرست انتظار و تاریخچه رویدادهای لغوشده را اینجا
            دنبال کنید.
          </p>
        </div>

        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-control)] bg-[var(--surface-card)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
        >
          <span>مرور رویدادهای بیشتر</span>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {myEventsQuery.isPending ? (
        <LoadingState label="در حال بارگذاری رویدادهای ثبت‌نام‌شده..." lines={4} />
      ) : myEventsQuery.isError ? (
        <ErrorAlert
          title="خطا در دریافت رویدادهای من"
          message={
            myEventsQuery.error instanceof Error
              ? myEventsQuery.error.message
              : 'بارگذاری فهرست رویدادهای شما با خطا مواجه شد.'
          }
          onRetry={() => void myEventsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="هنوز در هیچ رویدادی ثبت‌نام نکرده‌اید"
          description="می‌توانید از کاتالوگ رویدادهای دانشگاه، رویدادهای علمی و کارگاه‌های پیش‌رو را مشاهده و ثبت‌نام کنید."
          icon={<BookmarkCheck className="h-6 w-6" aria-hidden="true" />}
          action={
            <Link
              to="/"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent-solid)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)]"
            >
              مشاهده رویدادهای دانشگاه
            </Link>
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {items.map((item) => {
            const isEventCancelled = item.event.status === EventStatus.CANCELLED;
            const hasStarted = new Date(item.event.startsAt).getTime() <= renderedAtMs;
            const canCancel = !isEventCancelled && !hasStarted;

            return (
              <li key={item.id}>
                <Card
                  className={
                    isEventCancelled
                      ? 'flex h-full flex-col justify-between border-[var(--status-cancelled-border)]'
                      : 'flex h-full flex-col justify-between'
                  }
                >
                  <div>
                    <CardHeader className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <EventCategoryBadge category={item.event.category} />

                        {isEventCancelled ? (
                          <Badge variant="cancelled">لغوشده</Badge>
                        ) : (
                          <RegistrationStatusBadge
                            status={item.status}
                            waitlistPosition={item.waitlistPosition}
                          />
                        )}
                      </div>

                      <CardTitle as="h2" className="text-lg">
                        <Link
                          to={`/events/${item.event.id}`}
                          className="rounded-md text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                        >
                          {item.event.title}
                        </Link>
                      </CardTitle>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      {isEventCancelled ? (
                        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--status-cancelled-border)] bg-[var(--status-cancelled-bg)] p-3 text-xs leading-relaxed text-[var(--text-primary)]">
                          <XCircle
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-cancelled)]"
                            aria-hidden="true"
                          />
                          <span>
                            این رویداد توسط برگزارکننده لغو شده است و در فهرست رویدادهای عمومی نمایش
                            داده نمی‌شود.
                          </span>
                        </div>
                      ) : item.promotedAt && item.status === RegistrationStatus.CONFIRMED ? (
                        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] p-3 text-xs leading-relaxed text-[var(--text-primary)]">
                          <Sparkles
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-confirmed)]"
                            aria-hidden="true"
                          />
                          <span>
                            ثبت‌نام شما از فهرست انتظار به‌صورت خودکار به «ثبت‌نام قطعی» ارتقا یافته
                            است.
                          </span>
                        </div>
                      ) : null}

                      <ul className="space-y-2 text-xs text-[var(--text-secondary)]">
                        <li className="flex items-start gap-2">
                          <CalendarDays
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                            aria-hidden="true"
                          />
                          <span className="tabular-nums-fa font-medium text-[var(--text-primary)]">
                            <span className="sr-only">زمان برگزاری: </span>
                            {formatPersianDateRange(item.event.startsAt, item.event.endsAt)}
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <MapPin
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                            aria-hidden="true"
                          />
                          <span>
                            <span className="sr-only">مکان برگزاری: </span>
                            {item.event.location}
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <User
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                            aria-hidden="true"
                          />
                          <span>برگزارکننده: {item.event.organizerName}</span>
                        </li>
                      </ul>

                      {!isEventCancelled && hasStarted ? (
                        <Badge variant="started">رویداد آغاز شده است</Badge>
                      ) : null}
                    </CardContent>
                  </div>

                  <CardFooter>
                    <Link
                      to={`/events/${item.event.id}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-control)] bg-[var(--surface-card)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                    >
                      مشاهده جزئیات
                    </Link>

                    {canCancel ? (
                      <Button
                        variant="danger"
                        onClick={() => {
                          setCancelError(null);
                          setPendingCancelItem(item);
                        }}
                      >
                        لغو ثبت‌نام
                      </Button>
                    ) : null}
                  </CardFooter>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmActionDialog
        open={pendingCancelItem !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingCancelItem(null);
          }
        }}
        title="تأیید لغو ثبت‌نام"
        description={
          pendingCancelItem
            ? pendingCancelItem.status === RegistrationStatus.CONFIRMED
              ? `آیا از لغو ثبت‌نام قطعی خود در رویداد «${pendingCancelItem.event.title}» مطمئن هستید؟ با لغو ثبت‌نام، جایگاه شما در صورت وجود فهرست انتظار به نفر اول واگذار می‌شود.`
              : `آیا از خروج از فهرست انتظار رویداد «${pendingCancelItem.event.title}» مطمئن هستید؟`
            : ''
        }
        confirmLabel="بله، ثبت‌نام لغو شود"
        cancelLabel="انصراف"
        confirmVariant="danger"
        loading={cancelMutation.isPending}
        loadingText="در حال لغو ثبت‌نام..."
        errorMessage={cancelError}
        onConfirm={() => void handleConfirmCancel()}
      />
    </section>
  );
}
