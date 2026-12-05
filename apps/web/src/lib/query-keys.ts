import type { EventCategory, Role } from '@campus-events/shared';

export interface EventsCatalogFilterKey {
  search?: string;
  category?: EventCategory;
  page?: number;
  limit?: number;
}

export interface AdminUsersFilterKey {
  search?: string;
  role?: Role;
  page?: number;
  limit?: number;
}

/**
 * Centralized TanStack Query v5 key factory preventing key drift between queries and invalidations.
 */
export const queryKeys = {
  events: {
    all: ['events'] as const,
    catalog: (filters: EventsCatalogFilterKey) => ['events', 'catalog', filters] as const,
    detail: (eventId: string) => ['events', 'detail', eventId] as const,
    mine: () => ['events', 'mine'] as const,
    participants: (eventId: string) => ['events', 'participants', eventId] as const,
  },
  registrations: {
    all: ['registrations'] as const,
    mine: () => ['registrations', 'mine'] as const,
  },
  admin: {
    all: ['admin'] as const,
    users: (filters: AdminUsersFilterKey) => ['admin', 'users', filters] as const,
  },
} as const;
