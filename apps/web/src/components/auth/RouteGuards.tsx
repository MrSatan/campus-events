import { ROLE_LABELS_FA, type Role } from '@campus-events/shared';
import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { resolveRedirectTarget } from '../../lib/auth-redirect';
import { useDocumentTitle } from '../../lib/use-document-title';
import { useAuth } from '../../providers/AuthProvider';
import { Badge } from '../ui/Badge';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '../ui/Card';
import { LoadingState } from '../ui/Skeleton';

/**
 * Clean Persian 403 Forbidden view rendered when an authenticated user lacks the required role.
 */
export function ForbiddenView({ requiredRoles }: { requiredRoles: Role[] }) {
  const { user } = useAuth();
  useDocumentTitle('عدم دسترسی');

  const requiredLabels = requiredRoles.map((role) => ROLE_LABELS_FA[role]).join(' یا ');

  return (
    <div className="mx-auto max-w-xl py-8">
      <Card>
        <CardHeader>
          <div className="mb-2">
            <Badge
              variant="cancelled"
              icon={<ShieldAlert className="h-4 w-4" aria-hidden="true" />}
            >
              خطای ۴۰۳ — دسترسی غیرمجاز
            </Badge>
          </div>
          <CardTitle as="h1" id="page-title" className="text-xl">
            شما مجوز دسترسی به این صفحه را ندارید
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-[var(--text-secondary)]">
          <p>
            این بخش فقط برای نقش{' '}
            <strong className="text-[var(--text-primary)]">{requiredLabels}</strong> در دسترس است.
          </p>
          {user ? (
            <p>
              نقش فعلی حساب شما:{' '}
              <strong className="text-[var(--text-primary)]">{ROLE_LABELS_FA[user.role]}</strong>
            </p>
          ) : null}
        </CardContent>
        <CardFooter>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent-solid)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)]"
          >
            بازگشت به صفحه رویدادها
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}

/**
 * Protects routes requiring an authenticated user; preserves attempted location for post-login redirect.
 */
export function RequireAuth() {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingState label="در حال بررسی وضعیت نشست کاربری..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

/**
 * Protects routes restricted to specific single-role users (`STUDENT`, `ORGANIZER`, `ADMIN`).
 */
export function RequireRole({ allowedRoles }: { allowedRoles: Role[] }) {
  const { user, isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingState label="در حال بررسی سطح دسترسی..." />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <ForbiddenView requiredRoles={allowedRoles} />;
  }

  return <Outlet />;
}

/**
 * Redirects already-authenticated users away from guest-only auth routes (`/login`, `/register`).
 */
export function GuestOnly() {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingState label="در حال بارگذاری..." />;
  }

  if (isAuthenticated) {
    return <Navigate to={resolveRedirectTarget(location.state)} replace />;
  }

  return <Outlet />;
}
