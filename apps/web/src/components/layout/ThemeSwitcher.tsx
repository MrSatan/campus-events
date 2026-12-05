import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '../../lib/cn';
import type { ThemePreference } from '../../lib/theme';
import { useNotification } from '../../providers/NotificationProvider';
import { THEME_LABELS_FA, useTheme } from '../../providers/ThemeProvider';
import { Button } from '../ui/Button';

function ThemeIcon({ preference }: { preference: ThemePreference }) {
  if (preference === 'dark') {
    return <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
  if (preference === 'light') {
    return <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
  return <Monitor className="h-4 w-4 shrink-0" aria-hidden="true" />;
}

/**
 * Accessible header theme button cycling `system -> light -> dark -> system`
 * with polite live-region feedback.
 */
export function ThemeSwitcher({ className }: { className?: string }) {
  const { theme, cycleTheme } = useTheme();
  const { announcePolite } = useNotification();

  const handleToggle = () => {
    const next = cycleTheme();
    announcePolite(`پوسته به حالت ${THEME_LABELS_FA[next]} تغییر یافت.`);
  };

  return (
    <Button
      variant="secondary"
      size="md"
      onClick={handleToggle}
      aria-label={`تغییر پوسته — حالت فعلی: ${THEME_LABELS_FA[theme]}`}
      startIcon={<ThemeIcon preference={theme} />}
      className={cn('px-2.5 sm:px-4', className)}
    >
      <span className="hidden sm:inline">پوسته: {THEME_LABELS_FA[theme]}</span>
      <span className="sm:hidden">{THEME_LABELS_FA[theme]}</span>
    </Button>
  );
}

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: 'light', label: 'روشن' },
  { value: 'dark', label: 'تیره' },
  { value: 'system', label: 'سیستم' },
];

/**
 * Direct 3-way theme selector rendered inside the desktop sidebar.
 */
export function SidebarThemeSelector() {
  const { theme, setTheme } = useTheme();
  const { announcePolite } = useNotification();

  const handleSelect = (next: ThemePreference) => {
    setTheme(next);
    announcePolite(`پوسته به حالت ${THEME_LABELS_FA[next]} تغییر یافت.`);
  };

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-[var(--text-secondary)]">حالت نمایش</p>
      <div
        role="radiogroup"
        aria-label="انتخاب پوسته"
        className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-1"
      >
        {THEME_OPTIONS.map((option) => {
          const isSelected = theme === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => handleSelect(option.value)}
              className={cn(
                'inline-flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors',
                isSelected
                  ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              <ThemeIcon preference={option.value} />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
