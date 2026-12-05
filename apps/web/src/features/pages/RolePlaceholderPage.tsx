import { Layers } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '../../components/ui';
import { useDocumentTitle } from '../../lib/use-document-title';

export interface RolePlaceholderPageProps {
  title: string;
  description: string;
}

/**
 * Role-protected placeholder route view prepared for Phase 7 feature implementation.
 */
export function RolePlaceholderPage({ title, description }: RolePlaceholderPageProps) {
  useDocumentTitle(title);

  return (
    <section aria-labelledby="page-title" className="space-y-6">
      <h1 id="page-title" className="text-2xl font-bold text-[var(--text-primary)]">
        {title}
      </h1>

      <EmptyState
        title="آماده پیاده‌سازی در فاز ۷"
        description={description}
        icon={<Layers className="h-6 w-6" aria-hidden="true" />}
        action={
          <Link
            to="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-control)] bg-[var(--surface-card)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
          >
            بازگشت به رویدادها
          </Link>
        }
      />
    </section>
  );
}
