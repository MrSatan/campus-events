import { Compass } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '../../components/ui';
import { useDocumentTitle } from '../../lib/use-document-title';

/**
 * Accessible Persian 404 page.
 */
export function NotFoundPage() {
  useDocumentTitle('صفحه یافت نشد');

  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-lg py-8">
      <h1 id="page-title" className="sr-only">
        صفحه مورد نظر یافت نشد
      </h1>
      <EmptyState
        title="صفحه مورد نظر یافت نشد (۴۰۴)"
        description="نشانی واردشده معتبر نیست یا این صفحه جابه‌جا شده است."
        icon={<Compass className="h-6 w-6" aria-hidden="true" />}
        action={
          <Link
            to="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent-solid)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)]"
          >
            بازگشت به صفحه اصلی
          </Link>
        }
      />
    </section>
  );
}
