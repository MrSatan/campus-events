import { useEffect } from 'react';

const APP_BRAND = 'Campus Events';

/**
 * Updates `document.title` for the active route to assist screen-reader orientation and browser tabs.
 */
export function useDocumentTitle(pageTitle: string): void {
  useEffect(() => {
    document.title = `${pageTitle} | ${APP_BRAND}`;
  }, [pageTitle]);
}
