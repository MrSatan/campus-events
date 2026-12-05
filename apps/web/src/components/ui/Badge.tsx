import { CalendarOff, CheckCircle2, Clock, Info, Users, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type BadgeVariant =
  'confirmed' | 'waitlisted' | 'cancelled' | 'full' | 'started' | 'info' | 'neutral';

export interface BadgeProps {
  variant?: BadgeVariant;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  confirmed:
    'border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed)]',
  waitlisted:
    'border-[var(--status-waitlisted-border)] bg-[var(--status-waitlisted-bg)] text-[var(--status-waitlisted)]',
  cancelled:
    'border-[var(--status-cancelled-border)] bg-[var(--status-cancelled-bg)] text-[var(--status-cancelled)]',
  full: 'border-[var(--status-waitlisted-border)] bg-[var(--status-waitlisted-bg)] text-[var(--status-waitlisted)]',
  started: 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-secondary)]',
  info: 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]',
  neutral: 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-secondary)]',
};

function DefaultBadgeIcon({ variant }: { variant: BadgeVariant }) {
  switch (variant) {
    case 'confirmed':
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'waitlisted':
      return <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'cancelled':
      return <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'full':
      return <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'started':
      return <CalendarOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'info':
    case 'neutral':
      return <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
}

/**
 * Multi-modal status/category badge combining an icon, clear Persian text, and semantic border/surface
 * so status is never communicated by color alone (deaf & color-blind friendly).
 */
export function Badge({ variant = 'neutral', icon, children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
        VARIANT_STYLES[variant],
        className,
      )}
    >
      {icon !== undefined ? icon : <DefaultBadgeIcon variant={variant} />}
      <span>{children}</span>
    </span>
  );
}
