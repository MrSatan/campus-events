import { createContext, useContext, type ReactNode } from 'react';
import { apiClient, type ApiClient } from '../lib/api-client';

const ApiClientContext = createContext<ApiClient>(apiClient);

export interface ApiClientProviderProps {
  client?: ApiClient;
  children: ReactNode;
}

/**
 * Provides the active `ApiClient` instance so feature hooks and unit tests share one DI boundary.
 */
export function ApiClientProvider({ client = apiClient, children }: ApiClientProviderProps) {
  return <ApiClientContext.Provider value={client}>{children}</ApiClientContext.Provider>;
}

/**
 * Returns the injected `ApiClient` instance from the nearest `ApiClientProvider`.
 */
export function useApiClient(): ApiClient {
  return useContext(ApiClientContext);
}
