import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

/**
 * Accessible multi-line textarea with WCAG AA control contrast and RTL alignment.
 */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ hasError = false, className, rows = 4, ...rest }, ref) => {
    return (
      <textarea
        ref={ref}
        rows={rows}
        aria-invalid={hasError || rest['aria-invalid']}
        className={cn(
          'w-full min-h-24 rounded-xl border bg-[var(--surface-card)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/80 transition-colors disabled:cursor-not-allowed disabled:opacity-60',
          hasError
            ? 'border-[var(--status-cancelled)] bg-[var(--status-cancelled-bg)]/30'
            : 'border-[var(--border-control)] hover:border-[var(--text-primary)]/70',
          className,
        )}
        {...rest}
      />
    );
  },
);

Textarea.displayName = 'Textarea';
