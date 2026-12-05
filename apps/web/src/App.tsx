import {
  EVENT_CATEGORY_LABELS_FA,
  EVENT_CATEGORY_VALUES,
  ROLE_LABELS_FA,
  ROLE_VALUES,
} from '@campus-events/shared';
import { CalendarDays, CheckCircle2, Monitor, Moon, Sun, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  THEME_LABELS_FA,
  applyThemePreference,
  getNextThemePreference,
  getStoredThemePreference,
  type ThemePreference,
} from './lib/theme';

function ThemeIcon({ preference }: { preference: ThemePreference }) {
  if (preference === 'dark') {
    return <Moon className="h-5 w-5" aria-hidden="true" />;
  }
  if (preference === 'light') {
    return <Sun className="h-5 w-5" aria-hidden="true" />;
  }
  return <Monitor className="h-5 w-5" aria-hidden="true" />;
}

/**
 * Phase 1 accessible RTL Persian application shell placeholder.
 */
export function App() {
  const [theme, setTheme] = useState<ThemePreference>(() => getStoredThemePreference());
  const [announcement, setAnnouncement] = useState<string>('');

  useEffect(() => {
    applyThemePreference(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    const next = getNextThemePreference(theme);
    setTheme(next);
    setAnnouncement(`پوسته به حالت ${THEME_LABELS_FA[next]} تغییر یافت.`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-50 focus:rounded-lg focus:bg-[var(--accent-primary)] focus:px-4 focus:py-2 focus:text-white"
      >
        پرش به محتوای اصلی
      </a>

      <div aria-live="polite" role="status" className="sr-only">
        {announcement}
      </div>

      <header className="border-b border-[var(--border-subtle)] bg-[var(--surface-card)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white dark:bg-blue-500">
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-base font-bold text-[var(--text-primary)]">Campus Events</p>
              <p className="text-xs text-[var(--text-secondary)]">
                سامانه ثبت‌نام رویدادهای دانشگاه
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={`تغییر پوسته — حالت فعلی: ${THEME_LABELS_FA[theme]}`}
            className="inline-flex min-h-11 min-w-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] transition hover:opacity-90"
          >
            <ThemeIcon preference={theme} />
            <span>پوسته: {THEME_LABELS_FA[theme]}</span>
          </button>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6"
      >
        <section aria-labelledby="page-title" className="space-y-6">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-xs">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>زیرساخت پایه فاز ۱ آماده است</span>
            </div>

            <h1 id="page-title" className="text-2xl font-bold sm:text-3xl">
              سامانه یکپارچه ثبت‌نام رویدادهای دانشگاه
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
              پلتفرم فارسی راست‌به‌چپ با پشتیبانی از طراحی واکنش‌گرا، حالت شب بدون چشمک و
              استانداردهای دسترس‌پذیری WCAG 2.1 AA برای تمامی دانشجویان، برگزارکنندگان و مدیران.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <CalendarDays className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>دسته‌بندی رویدادها</span>
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {EVENT_CATEGORY_VALUES.map((category) => (
                  <li
                    key={category}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-sm font-medium"
                  >
                    {EVENT_CATEGORY_LABELS_FA[category]}
                  </li>
                ))}
              </ul>
            </article>

            <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Users className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>نقش‌های کاربری سامانه</span>
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {ROLE_VALUES.map((role) => (
                  <li
                    key={role}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-sm font-medium"
                  >
                    {ROLE_LABELS_FA[role]}
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--surface-card)] py-4 text-center text-xs text-[var(--text-secondary)]">
        Campus Events — پروژه مهندسی نرم‌افزار دانشگاهی
      </footer>
    </div>
  );
}

export default App;
