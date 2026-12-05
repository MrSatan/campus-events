/**
 * Joins conditional class names cleanly without runtime overhead.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
