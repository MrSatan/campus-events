import type { AuthUserDto } from '@campus-events/shared';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import type { ApiClient } from '../lib/api-client';
import { createAppQueryClient } from '../lib/query-client';
import type { ThemePreference } from '../lib/theme';
import { ApiClientProvider } from './ApiClientProvider';
import { AuthProvider } from './AuthProvider';
import { NotificationProvider } from './NotificationProvider';
import { ThemeProvider } from './ThemeProvider';

export interface AppProvidersProps {
  children: ReactNode;
  queryClient?: QueryClient;
  apiClient?: ApiClient;
  initialUser?: AuthUserDto | null;
  skipInitialAuthRestore?: boolean;
  initialTheme?: ThemePreference;
}

/**
 * Root application provider hierarchy:
 * TanStack Query -> ThemeProvider -> NotificationProvider (LiveAnnouncer + Radix Toast) -> AuthProvider.
 */
export function AppProviders({
  children,
  queryClient: providedQueryClient,
  apiClient,
  initialUser,
  skipInitialAuthRestore,
  initialTheme,
}: AppProvidersProps) {
  const [queryClient] = useState(() => providedQueryClient ?? createAppQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider initialTheme={initialTheme}>
        <NotificationProvider>
          <ApiClientProvider client={apiClient}>
            <AuthProvider
              client={apiClient}
              initialUser={initialUser}
              skipInitialRestore={skipInitialAuthRestore}
            >
              {children}
            </AuthProvider>
          </ApiClientProvider>
        </NotificationProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
