import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatPersianNumber } from '../../lib/format-fa';
import { Button } from '../ui';

export interface PaginationBarProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  isFetching?: boolean;
}

/**
 * Accessible pagination controls (`44px+` touch targets) for paginated catalog and admin tables.
 */
export function PaginationBar({
  page,
  totalPages,
  onPageChange,
  isFetching = false,
}: PaginationBarProps) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label="صفحه‌بندی نتایج"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-3"
    >
      <p className="tabular-nums-fa text-sm text-[var(--text-secondary)]">
        صفحه <strong className="text-[var(--text-primary)]">{formatPersianNumber(page)}</strong> از{' '}
        <strong className="text-[var(--text-primary)]">{formatPersianNumber(totalPages)}</strong>
      </p>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="md"
          disabled={page <= 1 || isFetching}
          onClick={() => onPageChange(page - 1)}
          startIcon={<ChevronRight className="h-4 w-4" aria-hidden="true" />}
        >
          صفحه قبل
        </Button>
        <Button
          variant="outline"
          size="md"
          disabled={page >= totalPages || isFetching}
          onClick={() => onPageChange(page + 1)}
          endIcon={<ChevronLeft className="h-4 w-4" aria-hidden="true" />}
        >
          صفحه بعد
        </Button>
      </div>
    </nav>
  );
}
