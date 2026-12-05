import { AlertCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: (fieldProps: {
    id: string;
    hasError: boolean;
    describedBy: string | undefined;
  }) => ReactNode;
}

/**
 * Accessible form field wrapper linking `<label htmlFor>`, hint text, and field errors via `aria-describedby`.
 */
export function FormField({
  id,
  label,
  required = false,
  hint,
  error,
  className,
  children,
}: FormFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="block text-sm font-semibold text-[var(--text-primary)]">
        <span>{label}</span>
        {required ? (
          <span className="ms-1 text-[var(--status-cancelled)]" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      {children({
        id,
        hasError: Boolean(error),
        describedBy,
      })}

      {hint ? (
        <p id={hintId} className="text-xs text-[var(--text-secondary)]">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p
          id={errorId}
          className="flex items-center gap-1.5 text-xs font-medium text-[var(--status-cancelled)]"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
