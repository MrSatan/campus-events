import { Loader2 } from 'lucide-react';
import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-xl bg-[var(--surface-muted)]', className)}
      {...props}
    />
  );
}

export interface LoadingStateProps {
  label?: string;
  lines?: number;
  className?: string;
}

/**
 * Accessible loading container combining visual skeletons and explicit Persian loading text
 * (`aria-busy="true"`) for screen-reader and deaf users.
 */
export function LoadingState({
  label = 'در حال بارگذاری...',
  lines = 3,
  className,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        'space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6',
        className,
      )}
    >
      <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-primary)]" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: lines }, (_, index) => (
          <Skeleton key={index} className={cn('h-4', index === lines - 1 ? 'w-2/3' : 'w-full')} />
        ))}
      </div>
    </div>
  );
}
