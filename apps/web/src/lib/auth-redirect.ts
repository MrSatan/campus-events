/**
 * Safely resolves an internal post-login redirect target from React Router location state.
 */
export function resolveRedirectTarget(state: unknown, fallback = '/'): string {
  if (typeof state === 'object' && state !== null && 'from' in state) {
    const from = (state as { from?: { pathname?: unknown; search?: unknown } }).from;
    if (
      from &&
      typeof from.pathname === 'string' &&
      from.pathname.startsWith('/') &&
      !from.pathname.startsWith('//') &&
      from.pathname !== '/login' &&
      from.pathname !== '/register'
    ) {
      const search = typeof from.search === 'string' ? from.search : '';
      return `${from.pathname}${search}`;
    }
  }
  return fallback;
}
