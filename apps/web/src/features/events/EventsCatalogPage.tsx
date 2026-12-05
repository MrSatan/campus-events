import {
  EVENT_CATEGORY_LABELS_FA,
  EVENT_CATEGORY_VALUES,
  type EventCategory,
} from '@campus-events/shared';
import {
  CalendarSearch,
  Filter,
  LogIn,
  PlusCircle,
  Search,
  SlidersHorizontal,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { PaginationBar } from '../../components/events/PaginationBar';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  EmptyState,
  ErrorAlert,
  Input,
  LoadingState,
} from '../../components/ui';
import { cn } from '../../lib/cn';
import { formatPersianNumber } from '../../lib/format-fa';
import { useDebouncedValue } from '../../lib/use-debounced-value';
import { useDocumentTitle } from '../../lib/use-document-title';
import { useAuth } from '../../providers/AuthProvider';
import { useNotification } from '../../providers/NotificationProvider';
import { EventCard } from './EventCard';
import { usePublicEventsQuery } from './events.api';

const PAGE_LIMIT = 12;

/**
 * Public Events Catalog (`/`):
 * - Debounced title search + accessible category filter pills (scrollable bar + mobile filter sheet)
 * - Polite live region announcing result counts
 * - Responsive 1 -> 2 -> 3 column grid
 */
export function EventsCatalogPage() {
  useDocumentTitle('رویدادهای دانشگاه');

  const { isAuthenticated, isOrganizer } = useAuth();
  const { announcePolite } = useNotification();

  const [searchInput, setSearchInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<EventCategory | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);

  const catalogQuery = usePublicEventsQuery({
    search: debouncedSearch || undefined,
    category: selectedCategory,
    page,
    limit: PAGE_LIMIT,
  });

  const hasMountedRef = useRef(false);
  const totalResults = catalogQuery.data?.meta.total;
  const dataUpdatedAt = catalogQuery.dataUpdatedAt;

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (dataUpdatedAt > 0 && typeof totalResults === 'number') {
      announcePolite(`${formatPersianNumber(totalResults)} رویداد یافت شد.`);
    }
  }, [announcePolite, totalResults, dataUpdatedAt]);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    setPage(1);
  };

  const handleCategoryChange = (category: EventCategory | undefined) => {
    setSelectedCategory(category);
    setPage(1);
  };

  const resetFilters = () => {
    setSearchInput('');
    setSelectedCategory(undefined);
    setPage(1);
  };

  const hasActiveFilter = Boolean(searchInput.trim() || selectedCategory);
  const items = catalogQuery.data?.items ?? [];
  const meta = catalogQuery.data?.meta;

  return (
    <section aria-labelledby="page-title" className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <h1
              id="page-title"
              className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl"
            >
              رویدادهای پیش‌رو دانشگاه
            </h1>
            <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
              کارگاه‌ها، سمینارها، مسابقات و بازدیدهای علمی دانشگاه را مرور کنید و در چند ثانیه
              ثبت‌نام یا جایگاه فهرست انتظار خود را پیگیری کنید.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {!isAuthenticated ? (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent-solid)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)]"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>ورود به سامانه</span>
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-control)] bg-[var(--surface-card)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>ثبت‌نام دانشجو</span>
                </Link>
              </>
            ) : isOrganizer ? (
              <Link
                to="/organizer/events/new"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent-solid)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)]"
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                <span>ایجاد رویداد جدید</span>
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1 space-y-1.5">
            <label
              htmlFor="catalog-search"
              className="block text-sm font-semibold text-[var(--text-primary)]"
            >
              جست‌وجو در عنوان رویدادها
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
              <Input
                id="catalog-search"
                type="search"
                value={searchInput}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="مثلاً کارگاه Docker یا سمینار امنیت..."
                className="ps-10 pe-11"
              />
              {searchInput ? (
                <button
                  type="button"
                  aria-label="پاک‌کردن جست‌وجو"
                  onClick={() => handleSearchChange('')}
                  className="absolute top-1/2 end-1.5 inline-flex min-h-9 min-w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <Dialog open={filterSheetOpen} onOpenChange={setFilterSheetOpen}>
              <DialogTrigger asChild>
                <Button
                  variant="outline"
                  size="md"
                  startIcon={<SlidersHorizontal className="h-4 w-4" aria-hidden="true" />}
                  className="sm:hidden"
                >
                  {selectedCategory
                    ? `دسته: ${EVENT_CATEGORY_LABELS_FA[selectedCategory]}`
                    : 'فیلتر دسته‌بندی'}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>فیلتر دسته‌بندی رویدادها</DialogTitle>
                  <DialogDescription>
                    دسته‌بندی مورد نظر خود را برای فیلتر کردن رویدادهای پیش‌رو انتخاب کنید.
                  </DialogDescription>
                </DialogHeader>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={selectedCategory === undefined}
                    onClick={() => {
                      handleCategoryChange(undefined);
                      setFilterSheetOpen(false);
                    }}
                    className={cn(
                      'inline-flex min-h-11 cursor-pointer items-center rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors',
                      selectedCategory === undefined
                        ? 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-primary)]',
                    )}
                  >
                    همه دسته‌ها
                  </button>
                  {EVENT_CATEGORY_VALUES.map((category) => (
                    <button
                      key={category}
                      type="button"
                      aria-pressed={selectedCategory === category}
                      onClick={() => {
                        handleCategoryChange(category);
                        setFilterSheetOpen(false);
                      }}
                      className={cn(
                        'inline-flex min-h-11 cursor-pointer items-center rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors',
                        selectedCategory === category
                          ? 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-primary)]',
                      )}
                    >
                      {EVENT_CATEGORY_LABELS_FA[category]}
                    </button>
                  ))}
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setFilterSheetOpen(false)}>
                    بستن
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <p
              aria-live="polite"
              aria-atomic="true"
              className="tabular-nums-fa text-sm font-semibold text-[var(--text-secondary)]"
            >
              {meta
                ? `${formatPersianNumber(meta.total)} رویداد یافت شد`
                : catalogQuery.isPending
                  ? 'در حال دریافت رویدادها...'
                  : ''}
            </p>
          </div>
        </div>

        {/* Horizontal scrollable pills on mobile, inline wrap toolbar on tablet/desktop */}
        <div className="flex min-w-0 items-center gap-2">
          <Filter
            className="hidden h-4 w-4 shrink-0 text-[var(--text-secondary)] sm:block"
            aria-hidden="true"
          />
          <div
            role="group"
            aria-label="فیلتر بر اساس دسته‌بندی"
            className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          >
            <button
              type="button"
              aria-pressed={selectedCategory === undefined}
              onClick={() => handleCategoryChange(undefined)}
              className={cn(
                'inline-flex min-h-11 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm',
                selectedCategory === undefined
                  ? 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              همه دسته‌ها
            </button>

            {EVENT_CATEGORY_VALUES.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleCategoryChange(category)}
                  className={cn(
                    'inline-flex min-h-11 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm',
                    isSelected
                      ? 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {EVENT_CATEGORY_LABELS_FA[category]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Catalog Content */}
      {catalogQuery.isPending ? (
        <LoadingState label="در حال بارگذاری فهرست رویدادها..." lines={4} />
      ) : catalogQuery.isError ? (
        <ErrorAlert
          title="خطا در دریافت رویدادها"
          message={
            catalogQuery.error instanceof Error
              ? catalogQuery.error.message
              : 'بارگذاری فهرست رویدادها با خطا مواجه شد.'
          }
          onRetry={() => void catalogQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="رویدادی مطابق جست‌وجوی شما یافت نشد"
          description={
            hasActiveFilter
              ? 'عبارت جست‌وجو یا دسته‌بندی انتخاب‌شده نتیجه‌ای نداشت. می‌توانید فیلترها را بازنشانی کنید.'
              : 'در حال حاضر رویداد منتشرشده و پیش‌رویی در سامانه ثبت نشده است.'
          }
          icon={<CalendarSearch className="h-6 w-6" aria-hidden="true" />}
          action={
            hasActiveFilter ? (
              <Button variant="outline" onClick={resetFilters}>
                پاک‌کردن فیلترها
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {items.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>

          {meta ? (
            <PaginationBar
              page={meta.page}
              totalPages={meta.totalPages}
              onPageChange={setPage}
              isFetching={catalogQuery.isFetching}
            />
          ) : null}
        </>
      )}
    </section>
  );
}
