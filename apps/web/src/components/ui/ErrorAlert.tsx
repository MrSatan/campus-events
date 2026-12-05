import { AlertCircle, RefreshCw } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from './Button';

export interface ErrorAlertProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

/**
 * Assertive accessible error alert combining visual icon, high-contrast status surface,
 * Persian error message, and optional retry action.
 */
export function ErrorAlert({
  title = 'خطا در انجام عملیات',
  message,
  onRetry,
  retryLabel = 'تلاش مجدد',
  className,
}: ErrorAlertProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col gap-3 rounded-2xl border border-[var(--status-cancelled-border)] bg-[var(--status-cancelled-bg)] p-4 text-[var(--status-cancelled)] sm:flex-row sm:items-start sm:justify-between',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-sm font-bold">{title}</p>
          <p className="text-sm leading-relaxed text-[var(--text-primary)]">{message}</p>
        </div>
      </div>

      {onRetry ? (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          startIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          className="shrink-0 self-start"
        >
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
