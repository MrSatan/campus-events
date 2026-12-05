import {
  EVENT_CATEGORY_LABELS_FA,
  EVENT_CATEGORY_VALUES,
  ErrorCode,
  EventCategory,
  createEventSchema,
  updateEventSchema,
  type CreateEventDto,
  type PublicEventItemDto,
  type UpdateEventDto,
} from '@campus-events/shared';
import { ArrowRight, Save } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorAlert,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '../../components/ui';
import { ApiError } from '../../lib/api-client';
import { extractFormApiError, validateWithSchema } from '../../lib/form-errors';
import {
  formatPersianNumber,
  localDateTimeInputToIso,
  toLocalDateTimeInputValue,
} from '../../lib/format-fa';
import { useIdempotentKey } from '../../lib/use-idempotent-key';
import { useNotification } from '../../providers/NotificationProvider';

export interface EventFormProps {
  mode: 'create' | 'edit';
  initialEvent?: PublicEventItemDto;
  isSubmitting: boolean;
  onSubmitValid: (
    payload: CreateEventDto | UpdateEventDto,
    idempotencyKey: string,
  ) => Promise<void>;
}

/**
 * Shared accessible Create/Edit Event form validated with `@campus-events/shared` Zod schemas.
 * Maps server-side R6 `CAPACITY_BELOW_CONFIRMED` directly onto the capacity field and top alert.
 */
export function EventForm({ mode, initialEvent, isSubmitting, onSubmitValid }: EventFormProps) {
  const { announceAssertive } = useNotification();
  const { getKeyForIntent, settleIntent } = useIdempotentKey();

  const [title, setTitle] = useState(initialEvent?.title ?? '');
  const [category, setCategory] = useState<EventCategory>(
    initialEvent?.category ?? EventCategory.WORKSHOP,
  );
  const [startsAtInput, setStartsAtInput] = useState(() =>
    initialEvent ? toLocalDateTimeInputValue(initialEvent.startsAt) : '',
  );
  const [endsAtInput, setEndsAtInput] = useState(() =>
    initialEvent ? toLocalDateTimeInputValue(initialEvent.endsAt) : '',
  );
  const [location, setLocation] = useState(initialEvent?.location ?? '');
  const [capacityInput, setCapacityInput] = useState(() =>
    initialEvent ? String(initialEvent.capacity) : '20',
  );
  const [description, setDescription] = useState(initialEvent?.description ?? '');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const titleRef = useRef<HTMLInputElement>(null);
  const startsAtRef = useRef<HTMLInputElement>(null);
  const endsAtRef = useRef<HTMLInputElement>(null);
  const locationRef = useRef<HTMLInputElement>(null);
  const capacityRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const focusFirstInvalidField = (errors: Record<string, string>) => {
    if (errors.title) titleRef.current?.focus();
    else if (errors.startsAt) startsAtRef.current?.focus();
    else if (errors.endsAt) endsAtRef.current?.focus();
    else if (errors.location) locationRef.current?.focus();
    else if (errors.capacity) capacityRef.current?.focus();
    else if (errors.description) descriptionRef.current?.focus();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const candidatePayload = {
      title,
      description,
      category,
      startsAt: localDateTimeInputToIso(startsAtInput),
      endsAt: localDateTimeInputToIso(endsAtInput),
      location,
      capacity: capacityInput.trim() === '' ? 0 : Number(capacityInput),
    };

    const schema = mode === 'create' ? createEventSchema : updateEventSchema;
    const validation = validateWithSchema(schema, candidatePayload);

    if (!validation.success || !validation.data) {
      setFieldErrors(validation.fieldErrors);
      const summary = validation.summaryMessage ?? 'لطفاً خطاهای فرم را بررسی کنید.';
      setFormError(summary);
      announceAssertive(summary);
      focusFirstInvalidField(validation.fieldErrors);
      return;
    }

    setFieldErrors({});
    const signature = `${mode}:${initialEvent?.id ?? 'new'}:${JSON.stringify(validation.data)}`;
    const idempotencyKey = getKeyForIntent(signature);

    try {
      await onSubmitValid(validation.data, idempotencyKey);
      settleIntent();
    } catch (error) {
      settleIntent(error);
      const parsed = extractFormApiError(error);
      const nextFieldErrors = { ...parsed.fieldErrors };
      if (error instanceof ApiError && error.code === ErrorCode.CAPACITY_BELOW_CONFIRMED) {
        nextFieldErrors.capacity = parsed.message;
        capacityRef.current?.focus();
      }
      setFieldErrors(nextFieldErrors);
      setFormError(parsed.message);
      announceAssertive(parsed.message);
    }
  };

  const isEditMode = mode === 'edit';

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link
          to="/organizer/events"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 py-1 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>بازگشت به مدیریت رویدادها</span>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle as="h1" id="page-title" className="text-xl sm:text-2xl">
            {isEditMode ? 'ویرایش رویداد' : 'ایجاد رویداد جدید'}
          </CardTitle>
          <CardDescription>
            {isEditMode
              ? 'مشخصات رویداد را به‌روزرسانی کنید. افزایش ظرفیت به‌صورت خودکار داوطلبان فهرست انتظار را ارتقا می‌دهد.'
              : 'اطلاعات رویداد دانشگاهی را وارد کنید تا در کاتالوگ عمومی سامانه منتشر شود.'}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {formError ? <ErrorAlert title="خطا در ثبت اطلاعات رویداد" message={formError} /> : null}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-5">
            <FormField id="event-title" label="عنوان رویداد" required error={fieldErrors.title}>
              {({ id, hasError, describedBy }) => (
                <Input
                  ref={titleRef}
                  id={id}
                  type="text"
                  placeholder="مثلاً کارگاه تخصصی طراحی رابط کاربری دسترس‌پذیر"
                  value={title}
                  hasError={hasError}
                  aria-describedby={describedBy}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    clearFieldError('title');
                  }}
                />
              )}
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="event-category"
                label="دسته‌بندی رویداد"
                required
                error={fieldErrors.category}
              >
                {({ id, hasError, describedBy }) => (
                  <Select
                    value={category}
                    onValueChange={(nextValue) => {
                      setCategory(nextValue as EventCategory);
                      clearFieldError('category');
                    }}
                  >
                    <SelectTrigger id={id} hasError={hasError} aria-describedby={describedBy}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EVENT_CATEGORY_VALUES.map((item) => (
                        <SelectItem key={item} value={item}>
                          {EVENT_CATEGORY_LABELS_FA[item]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </FormField>

              <FormField
                id="event-capacity"
                label="ظرفیت کل (نفر)"
                required
                hint={
                  initialEvent
                    ? `ثبت‌نام قطعی فعلی: ${formatPersianNumber(initialEvent.confirmedCount)} نفر`
                    : 'حداقل ۱ و حداکثر ۱۰۰۰۰ نفر'
                }
                error={fieldErrors.capacity}
              >
                {({ id, hasError, describedBy }) => (
                  <Input
                    ref={capacityRef}
                    id={id}
                    type="number"
                    dir="ltr"
                    min={1}
                    max={10000}
                    step={1}
                    value={capacityInput}
                    hasError={hasError}
                    aria-describedby={describedBy}
                    onChange={(e) => {
                      setCapacityInput(e.target.value);
                      clearFieldError('capacity');
                    }}
                  />
                )}
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="event-starts-at"
                label="زمان شروع"
                required
                error={fieldErrors.startsAt}
              >
                {({ id, hasError, describedBy }) => (
                  <Input
                    ref={startsAtRef}
                    id={id}
                    type="datetime-local"
                    dir="ltr"
                    value={startsAtInput}
                    hasError={hasError}
                    aria-describedby={describedBy}
                    onChange={(e) => {
                      setStartsAtInput(e.target.value);
                      clearFieldError('startsAt');
                    }}
                  />
                )}
              </FormField>

              <FormField id="event-ends-at" label="زمان پایان" required error={fieldErrors.endsAt}>
                {({ id, hasError, describedBy }) => (
                  <Input
                    ref={endsAtRef}
                    id={id}
                    type="datetime-local"
                    dir="ltr"
                    value={endsAtInput}
                    hasError={hasError}
                    aria-describedby={describedBy}
                    onChange={(e) => {
                      setEndsAtInput(e.target.value);
                      clearFieldError('endsAt');
                    }}
                  />
                )}
              </FormField>
            </div>

            <FormField
              id="event-location"
              label="مکان برگزاری"
              required
              error={fieldErrors.location}
            >
              {({ id, hasError, describedBy }) => (
                <Input
                  ref={locationRef}
                  id={id}
                  type="text"
                  placeholder="مثلاً تالار ابوریحان — دانشکده مهندسی"
                  value={location}
                  hasError={hasError}
                  aria-describedby={describedBy}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    clearFieldError('location');
                  }}
                />
              )}
            </FormField>

            <FormField
              id="event-description"
              label="توضیحات رویداد"
              required
              hint="حداقل ۱۰ کاراکتر"
              error={fieldErrors.description}
            >
              {({ id, hasError, describedBy }) => (
                <Textarea
                  ref={descriptionRef}
                  id={id}
                  rows={5}
                  placeholder="سرفصل‌ها، مخاطبان هدف و پیش‌نیازهای شرکت در رویداد..."
                  value={description}
                  hasError={hasError}
                  aria-describedby={describedBy}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    clearFieldError('description');
                  }}
                />
              )}
            </FormField>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Link
                to="/organizer/events"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-control)] bg-[var(--surface-card)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
              >
                انصراف
              </Link>
              <Button
                type="submit"
                variant="primary"
                loading={isSubmitting}
                loadingText={isEditMode ? 'در حال ذخیره تغییرات...' : 'در حال ایجاد رویداد...'}
                startIcon={<Save className="h-4 w-4" aria-hidden="true" />}
              >
                {isEditMode ? 'ذخیره تغییرات رویداد' : 'انتشار رویداد'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
