import { EventStatus, RegistrationStatus, Role } from '@campus-events/shared';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Info,
  LogIn,
  MapPin,
  Pencil,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ConfirmActionDialog } from '../../components/events/ConfirmActionDialog';
import {
  CapacitySummary,
  EventCategoryBadge,
  EventDetailStatusBadge,
} from '../../components/events/EventStatusBadges';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorAlert,
  LoadingState,
} from '../../components/ui';
import { extractFormApiError } from '../../lib/form-errors';
import { formatPersianDateRange, formatPersianNumber } from '../../lib/format-fa';
import { useDocumentTitle } from '../../lib/use-document-title';
import { useIdempotentKey } from '../../lib/use-idempotent-key';
import { useAuth } from '../../providers/AuthProvider';
import { useNotification } from '../../providers/NotificationProvider';
import {
  useCancelRegistrationMutation,
  useEventDetailQuery,
  useRegisterForEventMutation,
} from './events.api';

/**
 * Event Detail Page (`/events/:id`):
 * - Dedicated 2-column desktop split (`8/12` details + `4/12` sticky registration card)
 * - Mobile vertical flow with non-overlapping sticky bottom CTA bar (single DOM control set)
 * - Exact server-authoritative status badges, R1–R5/R7 visual states, and `Idempotency-Key` support
 */
export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { user, isAuthenticated, isStudent, isOrganizer } = useAuth();
  const { toast, announcePolite, announceAssertive } = useNotification();
  const { getKeyForIntent, settleIntent } = useIdempotentKey();

  const detailQuery = useEventDetailQuery(id);
  const registerMutation = useRegisterForEventMutation();
  const cancelMutation = useCancelRegistrationMutation();

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [cancelDialogError, setCancelDialogError] = useState<string | null>(null);
  const [renderedAtMs] = useState(() => Date.now());

  const event = detailQuery.data;
  useDocumentTitle(event ? event.title : 'جزئیات رویداد');

  if (detailQuery.isPending) {
    return (
      <section aria-labelledby="page-title" className="space-y-4">
        <h1 id="page-title" className="sr-only">
          جزئیات رویداد
        </h1>
        <LoadingState label="در حال بارگذاری جزئیات رویداد..." lines={5} />
      </section>
    );
  }

  if (detailQuery.isError || !event) {
    return (
      <section aria-labelledby="page-title" className="space-y-5">
        <h1 id="page-title" className="text-xl font-bold text-[var(--text-primary)]">
          جزئیات رویداد
        </h1>
        <ErrorAlert
          title="خطا در دریافت اطلاعات رویداد"
          message={
            detailQuery.error instanceof Error
              ? detailQuery.error.message
              : 'رویداد مورد نظر یافت نشد.'
          }
          onRetry={() => void detailQuery.refetch()}
        />
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-control)] bg-[var(--surface-card)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>بازگشت به فهرست رویدادها</span>
        </Link>
      </section>
    );
  }

  const isCancelled = event.status === EventStatus.CANCELLED;
  const hasStarted = new Date(event.startsAt).getTime() <= renderedAtMs;
  const isClosed = isCancelled || hasStarted;
  const myRegistration = event.myRegistration;
  const isOwnOrganizerEvent = isOrganizer && user?.id === event.organizerId;

  const handleRegister = async () => {
    setActionError(null);
    const idempotencyKey = getKeyForIntent(`register:${event.id}`);

    try {
      const result = await registerMutation.mutateAsync({
        eventId: event.id,
        idempotencyKey,
      });
      settleIntent();

      if (result.status === RegistrationStatus.CONFIRMED) {
        const message = `ثبت‌نام قطعی شما در رویداد «${event.title}» انجام شد.`;
        toast({
          title: 'ثبت‌نام قطعی انجام شد',
          description: message,
          variant: 'success',
        });
        announcePolite(message);
      } else {
        const positionText =
          result.waitlistPosition !== null
            ? `نفر ${formatPersianNumber(result.waitlistPosition)}`
            : 'ثبت‌شده';
        const message = `ظرفیت تکمیل است؛ در فهرست انتظار ثبت شدید (جایگاه: ${positionText}).`;
        toast({
          title: 'ثبت‌نام در فهرست انتظار',
          description: message,
          variant: 'warning',
        });
        announcePolite(message);
      }
    } catch (error) {
      settleIntent(error);
      const parsed = extractFormApiError(error);
      setActionError(parsed.message);
      toast({
        title: 'ثبت‌نام انجام نشد',
        description: parsed.message,
        variant: 'error',
      });
      announceAssertive(parsed.message);
      void detailQuery.refetch();
    }
  };

  const handleConfirmCancel = async () => {
    setCancelDialogError(null);
    setActionError(null);
    const idempotencyKey = getKeyForIntent(`cancel:${event.id}`);

    try {
      await cancelMutation.mutateAsync({
        eventId: event.id,
        idempotencyKey,
      });
      settleIntent();
      setCancelDialogOpen(false);
      const message = `ثبت‌نام شما در رویداد «${event.title}» لغو شد.`;
      toast({
        title: 'لغو ثبت‌نام انجام شد',
        description: message,
        variant: 'info',
      });
      announcePolite(message);
    } catch (error) {
      settleIntent(error);
      const parsed = extractFormApiError(error);
      setCancelDialogError(parsed.message);
      announceAssertive(parsed.message);
      void detailQuery.refetch();
    }
  };

  return (
    <section aria-labelledby="page-title" className="space-y-6 pb-24 lg:pb-0">
      <div>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 py-1 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>بازگشت به فهرست رویدادها</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        {/* Main Event Details (8/12 on Desktop) */}
        <div className="space-y-6 lg:col-span-8">
          <Card>
            <CardHeader className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <EventCategoryBadge category={event.category} />
                <EventDetailStatusBadge
                  eventStatus={event.status}
                  hasStarted={hasStarted}
                  myRegistration={myRegistration}
                />
              </div>

              <CardTitle as="h1" id="page-title" className="text-2xl leading-snug sm:text-3xl">
                {event.title}
              </CardTitle>

              <p className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]">
                <User className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>برگزارکننده: {event.organizerName}</span>
              </p>
            </CardHeader>

            <CardContent className="space-y-6">
              {isCancelled ? (
                <div
                  role="status"
                  className="flex items-start gap-3 rounded-xl border border-[var(--status-cancelled-border)] bg-[var(--status-cancelled-bg)] p-4 text-sm text-[var(--text-primary)]"
                >
                  <XCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-cancelled)]"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="font-bold text-[var(--status-cancelled)]">
                      این رویداد توسط برگزارکننده لغو شده است
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      امکان ثبت‌نام جدید یا تغییر ثبت‌نام برای رویدادهای لغوشده وجود ندارد.
                    </p>
                  </div>
                </div>
              ) : hasStarted ? (
                <div
                  role="status"
                  className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4 text-sm text-[var(--text-primary)]"
                >
                  <Clock
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--text-secondary)]"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="font-bold">زمان شروع رویداد فرا رسیده است</p>
                    <p className="text-[var(--text-secondary)]">
                      پس از زمان شروع رویداد، ثبت‌نام یا لغو ثبت‌نام امکان‌پذیر نیست.
                    </p>
                  </div>
                </div>
              ) : null}

              <dl className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <dt className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                    <CalendarDays
                      className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                      aria-hidden="true"
                    />
                    <span>زمان برگزاری</span>
                  </dt>
                  <dd className="tabular-nums-fa text-sm font-bold text-[var(--text-primary)]">
                    {formatPersianDateRange(event.startsAt, event.endsAt)}
                  </dd>
                </div>

                <div className="space-y-1">
                  <dt className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                    <MapPin
                      className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                      aria-hidden="true"
                    />
                    <span>مکان برگزاری</span>
                  </dt>
                  <dd className="text-sm font-bold text-[var(--text-primary)]">{event.location}</dd>
                </div>

                <div className="space-y-1">
                  <dt className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                    <Users
                      className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                      aria-hidden="true"
                    />
                    <span>ظرفیت رویداد</span>
                  </dt>
                  <dd className="tabular-nums-fa text-sm font-bold text-[var(--text-primary)]">
                    {formatPersianNumber(event.capacity)} نفر (
                    {formatPersianNumber(event.confirmedCount)} ثبت‌نام قطعی)
                  </dd>
                </div>
              </dl>

              <div className="space-y-2.5">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">توضیحات رویداد</h2>
                <p className="whitespace-pre-line text-sm leading-7 text-[var(--text-secondary)] sm:text-base">
                  {event.description}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sticky Registration Action Card (4/12 Desktop, Single Responsive CTA Bar on Mobile) */}
        <aside aria-label="وضعیت و عملیات ثبت‌نام" className="lg:col-span-4 lg:sticky lg:top-24">
          <Card>
            <CardHeader>
              <CardTitle as="h2" className="text-base">
                وضعیت ثبت‌نام و ظرفیت
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  وضعیت فعلی شما:
                </span>
                <EventDetailStatusBadge
                  eventStatus={event.status}
                  hasStarted={hasStarted}
                  myRegistration={myRegistration}
                />
              </div>

              <CapacitySummary
                capacity={event.capacity}
                confirmedCount={event.confirmedCount}
                remainingCapacity={event.remainingCapacity}
              />

              {myRegistration?.status === RegistrationStatus.WAITLISTED ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-[var(--status-waitlisted-border)] bg-[var(--status-waitlisted-bg)] p-3 text-xs leading-relaxed text-[var(--text-primary)]">
                  <Clock
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-waitlisted)]"
                    aria-hidden="true"
                  />
                  <span>
                    در صورت لغو ثبت‌نام یکی از شرکت‌کنندگان قطعی یا افزایش ظرفیت، ارتقا به وضعیت
                    قطعی به‌صورت خودکار و به ترتیب ثبت‌نام انجام می‌شود.
                  </span>
                </div>
              ) : myRegistration?.status === RegistrationStatus.CONFIRMED ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] p-3 text-xs leading-relaxed text-[var(--text-primary)]">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-confirmed)]"
                    aria-hidden="true"
                  />
                  <span>صندلی شما در این رویداد به‌صورت قطعی رزرو شده است.</span>
                </div>
              ) : null}

              {actionError ? <ErrorAlert title="خطا" message={actionError} /> : null}

              {/* Single DOM CTA container: fixed bottom bar on mobile (< lg), static inside card on desktop (>= lg) */}
              <div className="fixed inset-x-0 bottom-16 z-30 border-t border-[var(--border-subtle)] bg-[var(--surface-card)]/95 px-4 py-2.5 shadow-lg backdrop-blur-xs lg:static lg:z-auto lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
                <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 lg:block">
                  <div className="min-w-0 lg:hidden">
                    <EventDetailStatusBadge
                      eventStatus={event.status}
                      hasStarted={hasStarted}
                      myRegistration={myRegistration}
                    />
                  </div>

                  {!isAuthenticated ? (
                    <Link
                      to="/login"
                      state={{ from: location }}
                      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--accent-solid)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)] lg:w-full"
                    >
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      <span>ورود برای ثبت‌نام</span>
                    </Link>
                  ) : isStudent ? (
                    isClosed ? (
                      <Button variant="secondary" disabled className="shrink-0 lg:w-full">
                        {isCancelled ? 'رویداد لغوشده' : 'رویداد آغاز شده است'}
                      </Button>
                    ) : myRegistration ? (
                      <Button
                        variant="danger"
                        onClick={() => {
                          setCancelDialogError(null);
                          setCancelDialogOpen(true);
                        }}
                        className="shrink-0 lg:w-full"
                      >
                        لغو ثبت‌نام
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        loading={registerMutation.isPending}
                        loadingText="در حال ثبت‌نام..."
                        onClick={() => void handleRegister()}
                        className="shrink-0 lg:w-full"
                      >
                        {event.remainingCapacity > 0
                          ? 'ثبت‌نام در رویداد'
                          : 'ثبت‌نام در فهرست انتظار'}
                      </Button>
                    )
                  ) : isOwnOrganizerEvent ? (
                    <div className="flex flex-wrap gap-2 lg:w-full lg:flex-col">
                      <Link
                        to={`/organizer/events/${event.id}/participants`}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent-solid)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)]"
                      >
                        <Users className="h-4 w-4" aria-hidden="true" />
                        <span>مشاهده شرکت‌کنندگان</span>
                      </Link>
                      {!isCancelled ? (
                        <Link
                          to={`/organizer/events/${event.id}/edit`}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-control)] bg-[var(--surface-card)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                          <span>ویرایش رویداد</span>
                        </Link>
                      ) : null}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                      <Info
                        className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                        aria-hidden="true"
                      />
                      <span>
                        {user?.role === Role.ADMIN || user?.role === Role.ORGANIZER
                          ? 'ثبت‌نام در رویدادها فقط برای حساب‌های دانشجویی فعال است.'
                          : 'ثبت‌نام فعال نیست.'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      <ConfirmActionDialog
        open={cancelDialogOpen}
        onOpenChange={setCancelDialogOpen}
        title="تأیید لغو ثبت‌نام"
        description={
          myRegistration?.status === RegistrationStatus.CONFIRMED
            ? `آیا از لغو ثبت‌نام قطعی خود در رویداد «${event.title}» مطمئن هستید؟ در صورت وجود فهرست انتظار، جایگاه شما به‌صورت خودکار به نفر اول فهرست انتظار واگذار می‌شود.`
            : `آیا از لغو درخواست خود و خروج از فهرست انتظار رویداد «${event.title}» مطمئن هستید؟`
        }
        confirmLabel="بله، ثبت‌نام لغو شود"
        cancelLabel="انصراف"
        confirmVariant="danger"
        loading={cancelMutation.isPending}
        loadingText="در حال لغو ثبت‌نام..."
        errorMessage={cancelDialogError}
        onConfirm={() => void handleConfirmCancel()}
      />
    </section>
  );
}
