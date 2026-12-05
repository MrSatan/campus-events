import { ROLE_LABELS_FA, ROLE_VALUES, Role, type AuthUserDto } from '@campus-events/shared';
import { CalendarDays, Search, ShieldCheck, UserCheck, Users, X } from 'lucide-react';
import { useState } from 'react';
import { ConfirmActionDialog } from '../../components/events/ConfirmActionDialog';
import { PaginationBar } from '../../components/events/PaginationBar';
import {
  Badge,
  Card,
  EmptyState,
  ErrorAlert,
  Input,
  LoadingState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui';
import { extractFormApiError } from '../../lib/form-errors';
import { formatPersianDate, formatPersianNumber } from '../../lib/format-fa';
import { useDebouncedValue } from '../../lib/use-debounced-value';
import { useDocumentTitle } from '../../lib/use-document-title';
import { useIdempotentKey } from '../../lib/use-idempotent-key';
import { useAuth } from '../../providers/AuthProvider';
import { useNotification } from '../../providers/NotificationProvider';
import { useAdminUsersQuery, useUpdateUserRoleMutation } from './admin.api';

const PAGE_LIMIT = 20;
const ALL_ROLES_OPTION = 'ALL';

function RoleBadge({ role }: { role: Role }) {
  if (role === Role.ADMIN) {
    return (
      <Badge variant="cancelled" icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}>
        {ROLE_LABELS_FA[role]}
      </Badge>
    );
  }
  if (role === Role.ORGANIZER) {
    return (
      <Badge variant="info" icon={<UserCheck className="h-3.5 w-3.5" aria-hidden="true" />}>
        {ROLE_LABELS_FA[role]}
      </Badge>
    );
  }
  return (
    <Badge variant="confirmed" icon={<Users className="h-3.5 w-3.5" aria-hidden="true" />}>
      {ROLE_LABELS_FA[role]}
    </Badge>
  );
}

/**
 * Admin User Management Panel (`/admin/users`):
 * - Summary KPI cards (total users, organizers, upcoming events)
 * - Debounced search + role filter
 * - Desktop semantic `<table>` & Mobile stacked cards
 * - Accessible role selector with confirmation modal and disabled self-account protection
 */
export function AdminUsersPage() {
  useDocumentTitle('مدیریت کاربران سامانه');

  const { user: currentUser } = useAuth();
  const { toast, announcePolite, announceAssertive } = useNotification();
  const { getKeyForIntent, settleIntent } = useIdempotentKey();

  const [searchInput, setSearchInput] = useState('');
  const [roleFilter, setRoleFilter] = useState<Role | undefined>(undefined);
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);

  const usersQuery = useAdminUsersQuery({
    search: debouncedSearch || undefined,
    role: roleFilter,
    page,
    limit: PAGE_LIMIT,
  });

  const updateRoleMutation = useUpdateUserRoleMutation();

  const [pendingRoleChange, setPendingRoleChange] = useState<{
    targetUser: AuthUserDto;
    nextRole: Role;
  } | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);

  const items = usersQuery.data?.items ?? [];
  const meta = usersQuery.data?.meta;
  const stats = usersQuery.data?.stats;

  const requestRoleChange = (targetUser: AuthUserDto, nextRoleValue: string) => {
    const nextRole = nextRoleValue as Role;
    if (nextRole === targetUser.role || targetUser.id === currentUser?.id) {
      return;
    }
    setRoleError(null);
    setPendingRoleChange({ targetUser, nextRole });
  };

  const handleConfirmRoleChange = async () => {
    if (!pendingRoleChange) {
      return;
    }

    setRoleError(null);
    const { targetUser, nextRole } = pendingRoleChange;
    const idempotencyKey = getKeyForIntent(`role:${targetUser.id}:${nextRole}`);

    try {
      const updated = await updateRoleMutation.mutateAsync({
        userId: targetUser.id,
        dto: { role: nextRole },
        idempotencyKey,
      });
      settleIntent();
      setPendingRoleChange(null);
      const message = `نقش کاربر «${updated.fullName}» به «${ROLE_LABELS_FA[updated.role]}» تغییر یافت.`;
      toast({
        title: 'نقش کاربر به‌روزرسانی شد',
        description: message,
        variant: 'success',
      });
      announcePolite(message);
    } catch (error) {
      settleIntent(error);
      const parsed = extractFormApiError(error);
      setRoleError(parsed.message);
      announceAssertive(parsed.message);
    }
  };

  return (
    <section aria-labelledby="page-title" className="space-y-6">
      <div className="space-y-1">
        <h1 id="page-title" className="text-2xl font-bold text-[var(--text-primary)]">
          مدیریت کاربران سامانه
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          جست‌وجوی کاربران، بررسی آمار کلی سامانه و ارتقا یا تغییر نقش حساب‌های کاربری (هر کاربر
          دقیقاً یک نقش فعال دارد).
        </p>
      </div>

      {/* KPI Summary Cards */}
      {stats ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[var(--text-secondary)]">کل کاربران</p>
                <p className="tabular-nums-fa mt-1 text-2xl font-bold text-[var(--text-primary)]">
                  {formatPersianNumber(stats.totalUsers)}
                </p>
              </div>
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--status-info-bg)] text-[var(--status-info)]">
                <Users className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[var(--text-secondary)]">برگزارکنندگان</p>
                <p className="tabular-nums-fa mt-1 text-2xl font-bold text-[var(--accent-primary)]">
                  {formatPersianNumber(stats.totalOrganizers)}
                </p>
              </div>
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed)]">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  رویدادهای پیش‌رو
                </p>
                <p className="tabular-nums-fa mt-1 text-2xl font-bold text-[var(--status-confirmed)]">
                  {formatPersianNumber(stats.upcomingEvents)}
                </p>
              </div>
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--accent-primary)]">
                <CalendarDays className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Search & Role Filter Toolbar */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:grid-cols-12 sm:items-end sm:p-5">
        <div className="space-y-1.5 sm:col-span-7">
          <label
            htmlFor="admin-user-search"
            className="block text-sm font-semibold text-[var(--text-primary)]"
          >
            جست‌وجو بر اساس نام یا ایمیل
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <Input
              id="admin-user-search"
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="نام کاربر یا نشانی ایمیل..."
              className="ps-10 pe-11"
            />
            {searchInput ? (
              <button
                type="button"
                aria-label="پاک‌کردن جست‌وجو"
                onClick={() => {
                  setSearchInput('');
                  setPage(1);
                }}
                className="absolute top-1/2 end-1.5 inline-flex min-h-9 min-w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="space-y-1.5 sm:col-span-5">
          <label
            htmlFor="admin-role-filter"
            className="block text-sm font-semibold text-[var(--text-primary)]"
          >
            فیلتر نقش کاربری
          </label>
          <Select
            value={roleFilter ?? ALL_ROLES_OPTION}
            onValueChange={(value) => {
              setRoleFilter(value === ALL_ROLES_OPTION ? undefined : (value as Role));
              setPage(1);
            }}
          >
            <SelectTrigger id="admin-role-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_ROLES_OPTION}>همه نقش‌ها</SelectItem>
              {ROLE_VALUES.map((role) => (
                <SelectItem key={role} value={role}>
                  {ROLE_LABELS_FA[role]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Directory Content */}
      {usersQuery.isPending ? (
        <LoadingState label="در حال بارگذاری فهرست کاربران..." lines={5} />
      ) : usersQuery.isError ? (
        <ErrorAlert
          title="خطا در دریافت کاربران"
          message={
            usersQuery.error instanceof Error
              ? usersQuery.error.message
              : 'بارگذاری فهرست کاربران با خطا مواجه شد.'
          }
          onRetry={() => void usersQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="کاربری با این مشخصات یافت نشد"
          description="عبارت جست‌وجو یا فیلتر نقش را تغییر دهید."
          icon={<Users className="h-6 w-6" aria-hidden="true" />}
        />
      ) : (
        <>
          {/* Mobile / Tablet Stacked Cards (< 1024px) */}
          <ul className="space-y-4 lg:hidden">
            {items.map((targetUser) => {
              const isSelf = targetUser.id === currentUser?.id;
              const hintId = `mobile-self-hint-${targetUser.id}`;

              return (
                <li key={targetUser.id}>
                  <Card className="space-y-4 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <p className="font-bold text-[var(--text-primary)]">
                          {targetUser.fullName}
                        </p>
                        <p className="truncate text-xs text-[var(--text-secondary)]" dir="ltr">
                          {targetUser.email}
                        </p>
                      </div>
                      <RoleBadge role={targetUser.role} />
                    </div>

                    <p className="tabular-nums-fa text-xs text-[var(--text-secondary)]">
                      تاریخ عضویت: {formatPersianDate(targetUser.createdAt)}
                    </p>

                    <div className="space-y-1.5">
                      <label
                        htmlFor={`mobile-role-${targetUser.id}`}
                        className="block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        تغییر نقش کاربری
                      </label>
                      <Select
                        value={targetUser.role}
                        disabled={isSelf || updateRoleMutation.isPending}
                        onValueChange={(nextRole) => requestRoleChange(targetUser, nextRole)}
                      >
                        <SelectTrigger
                          id={`mobile-role-${targetUser.id}`}
                          aria-label={`تغییر نقش ${targetUser.fullName}`}
                          aria-describedby={isSelf ? hintId : undefined}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLE_VALUES.map((role) => (
                            <SelectItem key={role} value={role}>
                              {ROLE_LABELS_FA[role]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {isSelf ? (
                        <p id={hintId} className="text-xs text-[var(--text-secondary)]">
                          حساب فعلی شما — امکان تغییر نقش حساب خودتان وجود ندارد.
                        </p>
                      ) : null}
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>

          {/* Desktop Semantic Table (1024px+) */}
          <div className="hidden overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-xs lg:block">
            <table className="w-full border-collapse text-start text-sm">
              <caption className="sr-only">فهرست کاربران سامانه و مدیریت نقش</caption>
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs font-bold text-[var(--text-secondary)]">
                <tr>
                  <th scope="col" className="px-4 py-3.5 text-start">
                    نام و نام خانوادگی
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-start">
                    ایمیل دانشگاهی
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-start">
                    نقش فعلی
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-start">
                    تاریخ عضویت
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-start">
                    تغییر نقش
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {items.map((targetUser) => {
                  const isSelf = targetUser.id === currentUser?.id;
                  const hintId = `desktop-self-hint-${targetUser.id}`;

                  return (
                    <tr key={targetUser.id} className="hover:bg-[var(--surface-muted)]/50">
                      <td className="px-4 py-3.5 font-semibold text-[var(--text-primary)]">
                        {targetUser.fullName}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                        <span dir="ltr">{targetUser.email}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <RoleBadge role={targetUser.role} />
                      </td>
                      <td className="tabular-nums-fa px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                        {formatPersianDate(targetUser.createdAt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="max-w-56 space-y-1">
                          <Select
                            value={targetUser.role}
                            disabled={isSelf || updateRoleMutation.isPending}
                            onValueChange={(nextRole) => requestRoleChange(targetUser, nextRole)}
                          >
                            <SelectTrigger
                              aria-label={`تغییر نقش ${targetUser.fullName}`}
                              aria-describedby={isSelf ? hintId : undefined}
                              title={
                                isSelf
                                  ? 'امکان تغییر نقش حساب کاربری خودتان وجود ندارد.'
                                  : undefined
                              }
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ROLE_VALUES.map((role) => (
                                <SelectItem key={role} value={role}>
                                  {ROLE_LABELS_FA[role]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {isSelf ? (
                            <p id={hintId} className="text-[11px] text-[var(--text-secondary)]">
                              حساب فعلی شما (غیرقابل تغییر)
                            </p>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {meta ? (
            <PaginationBar
              page={meta.page}
              totalPages={meta.totalPages}
              onPageChange={setPage}
              isFetching={usersQuery.isFetching}
            />
          ) : null}
        </>
      )}

      <ConfirmActionDialog
        open={pendingRoleChange !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingRoleChange(null);
          }
        }}
        title="تأیید تغییر نقش کاربر"
        description={
          pendingRoleChange
            ? `آیا از تغییر نقش «${pendingRoleChange.targetUser.fullName}» از «${ROLE_LABELS_FA[pendingRoleChange.targetUser.role]}» به «${ROLE_LABELS_FA[pendingRoleChange.nextRole]}» اطمینان دارید؟`
            : ''
        }
        confirmLabel="تأیید و تغییر نقش"
        cancelLabel="انصراف"
        confirmVariant="primary"
        loading={updateRoleMutation.isPending}
        loadingText="در حال به‌روزرسانی نقش..."
        errorMessage={roleError}
        onConfirm={() => void handleConfirmRoleChange()}
      />
    </section>
  );
}
