const persianNumberFormatter = new Intl.NumberFormat('fa-IR');

const persianDateFormatter = new Intl.DateTimeFormat('fa-IR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

const persianWeekdayDateFormatter = new Intl.DateTimeFormat('fa-IR', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

const persianTimeFormatter = new Intl.DateTimeFormat('fa-IR', {
  hour: '2-digit',
  minute: '2-digit',
});

const persianDateTimeFormatter = new Intl.DateTimeFormat('fa-IR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function parseValidDate(iso: string): Date | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Formats an integer using Persian digits (`fa-IR`).
 */
export function formatPersianNumber(value: number): string {
  return persianNumberFormatter.format(value);
}

/**
 * Formats an ISO timestamp into a Persian Jalali date string.
 */
export function formatPersianDate(iso: string): string {
  const date = parseValidDate(iso);
  return date ? persianDateFormatter.format(date) : 'نامشخص';
}

/**
 * Formats an ISO timestamp into a Persian Jalali date + time string.
 */
export function formatPersianDateTime(iso: string): string {
  const date = parseValidDate(iso);
  return date ? persianDateTimeFormatter.format(date) : 'نامشخص';
}

/**
 * Formats an event start/end ISO interval cleanly in Persian, avoiding repeated date labels
 * when start and end fall on the same Persian calendar day.
 */
export function formatPersianDateRange(startsAtIso: string, endsAtIso: string): string {
  const startsAt = parseValidDate(startsAtIso);
  const endsAt = parseValidDate(endsAtIso);
  if (!startsAt || !endsAt) {
    return 'نامشخص';
  }

  const startDay = persianDateFormatter.format(startsAt);
  const endDay = persianDateFormatter.format(endsAt);

  if (startDay === endDay) {
    return `${persianWeekdayDateFormatter.format(startsAt)}، ساعت ${persianTimeFormatter.format(startsAt)} تا ${persianTimeFormatter.format(endsAt)}`;
  }

  return `${persianDateTimeFormatter.format(startsAt)} تا ${persianDateTimeFormatter.format(endsAt)}`;
}

function padTwoDigits(part: number): string {
  return String(part).padStart(2, '0');
}

/**
 * Converts an ISO 8601 timestamp into the local `YYYY-MM-DDTHH:mm` value expected by `<input type="datetime-local">`.
 */
export function toLocalDateTimeInputValue(iso: string): string {
  const date = parseValidDate(iso);
  if (!date) {
    return '';
  }

  const year = date.getFullYear();
  const month = padTwoDigits(date.getMonth() + 1);
  const day = padTwoDigits(date.getDate());
  const hours = padTwoDigits(date.getHours());
  const minutes = padTwoDigits(date.getMinutes());

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Converts a `<input type="datetime-local">` value (`YYYY-MM-DDTHH:mm`) to an ISO 8601 UTC string.
 * Returns an empty string when empty or invalid so shared Zod schemas emit Persian validation errors.
 */
export function localDateTimeInputToIso(localValue: string): string {
  const trimmed = localValue.trim();
  if (!trimmed) {
    return '';
  }

  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toISOString();
}
