import { EventStatus, type UpdateEventDto } from '@campus-events/shared';
import { ArrowRight } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorAlert, LoadingState } from '../../components/ui';
import { useDocumentTitle } from '../../lib/use-document-title';
import { useAuth } from '../../providers/AuthProvider';
import { useNotification } from '../../providers/NotificationProvider';
import { useEventDetailQuery } from '../events/events.api';
import { EventForm } from './EventForm';
import { useUpdateEventMutation } from './organizer.api';

/**
 * Organizer Edit Event Page (`/organizer/events/:id/edit`).
 */
export function EditEventPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast, announcePolite } = useNotification();

  const detailQuery = useEventDetailQuery(id);
  const updateMutation = useUpdateEventMutation();

  const event = detailQuery.data;
  useDocumentTitle(event ? `ویرایش: ${event.title}` : 'ویرایش رویداد');

  if (detailQuery.isPending) {
    return (
      <section aria-labelledby="page-title" className="space-y-4">
        <h1 id="page-title" className="sr-only">
          ویرایش رویداد
        </h1>
        <LoadingState label="در حال بارگذاری اطلاعات رویداد..." lines={5} />
      </section>
    );
  }

  if (detailQuery.isError || !event) {
    return (
      <section aria-labelledby="page-title" className="space-y-4">
        <h1 id="page-title" className="text-xl font-bold text-[var(--text-primary)]">
          ویرایش رویداد
        </h1>
        <ErrorAlert
          title="خطا در بارگذاری رویداد"
          message={
            detailQuery.error instanceof Error
              ? detailQuery.error.message
              : 'رویداد مورد نظر یافت نشد.'
          }
          onRetry={() => void detailQuery.refetch()}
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

  if (event.organizerId !== user?.id) {
    return (
      <section aria-labelledby="page-title" className="space-y-4">
        <h1 id="page-title" className="text-xl font-bold text-[var(--text-primary)]">
          ویرایش رویداد
        </h1>
        <ErrorAlert
          title="عدم دسترسی"
          message="شما فقط مجاز به ویرایش رویدادهای ایجادشده توسط خودتان هستید."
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

  if (event.status === EventStatus.CANCELLED) {
    return (
      <section aria-labelledby="page-title" className="space-y-4">
        <h1 id="page-title" className="text-xl font-bold text-[var(--text-primary)]">
          ویرایش رویداد
        </h1>
        <ErrorAlert
          title="رویداد لغوشده قابل ویرایش نیست"
          message={`رویداد «${event.title}» قبلاً لغو شده است و امکان ویرایش آن وجود ندارد.`}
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

  return (
    <EventForm
      mode="edit"
      initialEvent={event}
      isSubmitting={updateMutation.isPending}
      onSubmitValid={async (payload, idempotencyKey) => {
        const updated = await updateMutation.mutateAsync({
          eventId: event.id,
          dto: payload as UpdateEventDto,
          idempotencyKey,
        });
        const message = `تغییرات رویداد «${updated.title}» ذخیره شد.`;
        toast({
          title: 'رویداد به‌روزرسانی شد',
          description: message,
          variant: 'success',
        });
        announcePolite(message);
        void navigate('/organizer/events');
      }}
    />
  );
}
