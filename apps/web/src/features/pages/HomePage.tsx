import {
  EVENT_CATEGORY_LABELS_FA,
  EVENT_CATEGORY_VALUES,
  ROLE_LABELS_FA,
  ROLE_VALUES,
} from '@campus-events/shared';
import { CalendarDays, CheckCircle2, LogIn, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { Link } from 'react-router';
import { Badge, Card, CardContent, CardHeader, CardTitle } from '../../components/ui';
import { useDocumentTitle } from '../../lib/use-document-title';
import { useAuth } from '../../providers/AuthProvider';

/**
 * Landing shell route (`/`) prepared for Phase 7's live events catalog.
 */
export function HomePage() {
  useDocumentTitle('رویدادهای دانشگاه');
  const { user, isAuthenticated } = useAuth();

  return (
    <section aria-labelledby="page-title" className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge
            variant="confirmed"
            icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            سیستم طراحی و احراز هویت آماده است
          </Badge>

          {isAuthenticated && user ? (
            <Badge variant="info" icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}>
              نشست فعال: {user.fullName} ({ROLE_LABELS_FA[user.role]})
            </Badge>
          ) : null}
        </div>

        <h1 id="page-title" className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
          سامانه یکپارچه ثبت‌نام رویدادهای دانشگاه
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
          پلتفرم فارسی راست‌به‌چپ با پشتیبانی از چیدمان اختصاصی موبایل و دسکتاپ، حالت شب بدون چشمک و
          استانداردهای دسترس‌پذیری WCAG 2.1 AA برای دانشجویان، برگزارکنندگان و مدیران.
        </p>

        {!isAuthenticated ? (
          <div className="mt-5 flex flex-wrap gap-3">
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
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>دسته‌بندی رویدادها</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-wrap gap-2">
              {EVENT_CATEGORY_VALUES.map((category) => (
                <li
                  key={category}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)]"
                >
                  {EVENT_CATEGORY_LABELS_FA[category]}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>نقش‌های کاربری سامانه</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-wrap gap-2">
              {ROLE_VALUES.map((role) => (
                <li
                  key={role}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)]"
                >
                  {ROLE_LABELS_FA[role]}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
