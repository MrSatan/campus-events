export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'campus-events-theme';

export const THEME_LABELS_FA: Record<ThemePreference, string> = {
  system: 'سیستم',
  light: 'روشن',
  dark: 'تیره',
};

const NEXT_THEME_MAP: Record<ThemePreference, ThemePreference> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

/**
 * Reads the saved theme preference safely from localStorage.
 */
export function getStoredThemePreference(): ThemePreference {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
  } catch {
    // Ignore storage access failures in private/restricted browsers
  }
  return 'system';
}

/**
 * Resolves whether dark mode should be active on `<html>` for the given preference.
 */
export function resolveIsDark(preference: ThemePreference): boolean {
  if (preference === 'dark') {
    return true;
  }
  if (preference === 'light') {
    return false;
  }
  return Boolean(
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
}

/**
 * Applies `.dark` class on the root element and persists preference.
 */
export function applyThemePreference(preference: ThemePreference): void {
  const isDark = resolveIsDark(preference);
  document.documentElement.classList.toggle('dark', isDark);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Ignore storage access failures
  }
}

/**
 * Cycles through `system -> light -> dark -> system`.
 */
export function getNextThemePreference(current: ThemePreference): ThemePreference {
  return NEXT_THEME_MAP[current];
}
