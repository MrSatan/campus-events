(function initThemeClass() {
  try {
    const key = 'campus-events-theme';
    const stored = window.localStorage.getItem(key);
    const prefersDark =
      Boolean(window.matchMedia) && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = stored === 'dark' || (stored !== 'light' && prefersDark);
    document.documentElement.classList.toggle('dark', isDark);
  } catch {
    // Ignore storage access errors in restricted browsing contexts
  }
})();
