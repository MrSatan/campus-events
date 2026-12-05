import type { CreateEventDto } from '@campus-events/shared';
import { useNavigate } from 'react-router';
import { useDocumentTitle } from '../../lib/use-document-title';
import { useNotification } from '../../providers/NotificationProvider';
import { EventForm } from './EventForm';
import { useCreateEventMutation } from './organizer.api';

/**
 * Organizer Create Event Page (`/organizer/events/new`).
 */
export function CreateEventPage() {
  useDocumentTitle('ایجاد رویداد جدید');

  const navigate = useNavigate();
  const { toast, announcePolite } = useNotification();
  const createMutation = useCreateEventMutation();

  return (
    <EventForm
      mode="create"
      isSubmitting={createMutation.isPending}
      onSubmitValid={async (payload, idempotencyKey) => {
        const created = await createMutation.mutateAsync({
          dto: payload as CreateEventDto,
          idempotencyKey,
        });
        const message = `رویداد «${created.title}» با موفقیت ایجاد و منتشر شد.`;
        toast({
          title: 'رویداد ایجاد شد',
          description: message,
          variant: 'success',
        });
        announcePolite(message);
        void navigate('/organizer/events');
      }}
    />
  );
}
