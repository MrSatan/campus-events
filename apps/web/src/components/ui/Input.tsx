import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

/**
 * Accessible text input with WCAG AA control borders (`--border-control`) and RTL support.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ hasError = false, className, ...rest }, ref) => {
    return (
      <input
        ref={ref}
        aria-invalid={hasError || rest['aria-invalid']}
        className={cn(
          'w-full min-h-11 rounded-xl border bg-[var(--surface-card)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/80 transition-colors disabled:cursor-not-allowed disabled:opacity-60',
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

Input.displayName = 'Input';
