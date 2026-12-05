import { ROLE_LABELS_FA, Role } from '@campus-events/shared';
import { CalendarDays, ChevronDown, LogOut, PlusCircle, UserCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { cn } from '../../lib/cn';
import { useAuth } from '../../providers/AuthProvider';
import { useNotification } from '../../providers/NotificationProvider';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/DropdownMenu';
import { SidebarThemeSelector, ThemeSwitcher } from './ThemeSwitcher';
import { getNavDestinations } from './navigation';

const MOBILE_NAV_GRID_COLS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

/**
 * Responsive dual-layout application shell:
 * - Mobile-first (`< 1024px`): compact top header + sticky bottom navigation bar (`>= 44x44px` touch targets)
 * - Desktop (`>= 1024px`): persistent 260px RTL right sidebar + top utility bar
 */
export function AppShell({ children }: { children?: ReactNode }) {
  const { user, isAuthenticated, isOrganizer, logout } = useAuth();
  const { toast } = useNotification();
  const navigate = useNavigate();

  const destinations = getNavDestinations(user);

  const handleLogout = async () => {
    await navigate('/', { replace: true });
    await logout();
    toast({
      title: 'خروج موفق',
      description: 'از حساب کاربری خود خارج شدید.',
      variant: 'info',
    });
  };

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)] lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:rounded-xl focus:bg-[var(--accent-solid)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-[var(--accent-solid-fg)] focus:shadow-lg"
      >
        پرش به محتوای اصلی
      </a>

      {/* Persistent Desktop RTL Right Sidebar (1024px+) */}
      <aside
        aria-label="نوار کناری سامانه"
        className="hidden lg:flex lg:w-[260px] lg:shrink-0 lg:flex-col lg:justify-between lg:border-e lg:border-[var(--border-subtle)] lg:bg-[var(--surface-card)]"
      >
        <div className="space-y-6 p-5">
          <Link to="/" className="flex items-center gap-3 rounded-xl p-1">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]">
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-[var(--text-primary)]">
                Campus Events
              </p>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                سامانه رویدادهای دانشگاه
              </p>
            </div>
          </Link>

          <nav aria-label="منوی اصلی" className="space-y-1.5">
            {destinations.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors',
                      isActive
                        ? 'bg-[var(--status-info-bg)] text-[var(--status-info)] border border-[var(--status-info-border)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)] border border-transparent',
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="space-y-4 border-t border-[var(--border-subtle)] p-5">
          <SidebarThemeSelector />

          {isAuthenticated && user ? (
            <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3">
              <div className="space-y-1">
                <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                  {user.fullName}
                </p>
                <p className="truncate text-xs text-[var(--text-secondary)]" dir="ltr">
                  {user.email}
                </p>
              </div>
              <Badge variant="info" icon={<UserCheck className="h-3.5 w-3.5" aria-hidden="true" />}>
                {ROLE_LABELS_FA[user.role]}
              </Badge>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleLogout()}
                startIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
                className="w-full"
              >
                خروج از حساب
              </Button>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              برای ثبت‌نام در رویدادها یا مدیریت آن‌ها وارد حساب خود شوید.
            </p>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/95 backdrop-blur-xs">
          <div className="mx-auto flex min-h-14 max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-6 lg:min-h-16">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <Link to="/" className="flex min-w-0 items-center gap-2 lg:hidden">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]">
                  <CalendarDays className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                    Campus Events
                  </p>
                  <p className="hidden truncate text-[11px] text-[var(--text-secondary)] sm:block">
                    رویدادهای دانشگاه
                  </p>
                </div>
              </Link>

              <p className="hidden text-sm font-semibold text-[var(--text-secondary)] lg:block">
                سامانه یکپارچه ثبت‌نام رویدادهای دانشگاه
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {isOrganizer ? (
                <Link
                  to="/organizer/events/new"
                  className="hidden min-h-10 items-center gap-2 rounded-xl bg-[var(--accent-solid)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)] lg:inline-flex"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  <span>ایجاد رویداد جدید</span>
                </Link>
              ) : null}

              <ThemeSwitcher />

              {isAuthenticated && user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label={`منوی حساب کاربری ${user.fullName}`}
                      className="inline-flex min-h-11 max-w-20 cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2 py-2 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 sm:max-w-44 sm:gap-1.5 sm:px-3 sm:text-sm"
                    >
                      <span className="truncate">{user.fullName}</span>
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
                        aria-hidden="true"
                      />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>
                      {user.fullName} ({ROLE_LABELS_FA[user.role]})
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {user.role === Role.STUDENT ? (
                      <DropdownMenuItem onSelect={() => void navigate('/my-events')}>
                        رویدادهای من
                      </DropdownMenuItem>
                    ) : null}
                    {user.role === Role.ORGANIZER ? (
                      <DropdownMenuItem onSelect={() => void navigate('/organizer/events')}>
                        مدیریت رویدادها
                      </DropdownMenuItem>
                    ) : null}
                    {user.role === Role.ADMIN ? (
                      <DropdownMenuItem onSelect={() => void navigate('/admin/users')}>
                        مدیریت کاربران
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem
                      onSelect={() => void handleLogout()}
                      className="text-[var(--status-cancelled)]"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>خروج از حساب</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Link
                  to="/login"
                  className="hidden min-h-11 items-center gap-2 rounded-xl border border-[var(--border-control)] bg-[var(--surface-card)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)] sm:inline-flex"
                >
                  ورود
                </Link>
              )}
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8"
        >
          {children ?? <Outlet />}
        </main>

        <footer className="border-t border-[var(--border-subtle)] bg-[var(--surface-card)] py-4 pb-20 text-center text-xs text-[var(--text-secondary)] lg:pb-4">
          Campus Events — سامانه ثبت‌نام رویدادهای دانشگاه
        </footer>
      </div>

      {/* Mobile Sticky Bottom Navigation (< 1024px) */}
      <nav
        aria-label="ناوبری موبایل"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--surface-card)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xs lg:hidden"
      >
        <ul
          className={cn(
            'mx-auto grid max-w-lg gap-1 px-2 py-1.5',
            MOBILE_NAV_GRID_COLS[destinations.length] ?? 'grid-cols-3',
          )}
        >
          {destinations.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-12 min-w-11 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-[11px] font-semibold transition-colors',
                      isActive
                        ? 'bg-[var(--status-info-bg)] text-[var(--status-info)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)]',
                    )
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
