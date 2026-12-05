import type {
  EventCategory,
  PublicEventItemDto,
  PublicEventsListResponseDto,
  RegistrationSummaryDto,
  StudentRegistrationsListResponseDto,
} from '@campus-events/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../../lib/api-client';
import { queryKeys } from '../../lib/query-keys';
import { useApiClient } from '../../providers/ApiClientProvider';

export interface PublicEventsParams {
  search?: string;
  category?: EventCategory;
  page?: number;
  limit?: number;
}

export function buildPublicEventsPath(params: PublicEventsParams): string {
  const searchParams = new URLSearchParams();
  const trimmedSearch = params.search?.trim();
  if (trimmedSearch) {
    searchParams.set('search', trimmedSearch);
  }
  if (params.category) {
    searchParams.set('category', params.category);
  }
  if (params.page && params.page > 1) {
    searchParams.set('page', String(params.page));
  }
  if (params.limit && params.limit !== 12) {
    searchParams.set('limit', String(params.limit));
  }

  const query = searchParams.toString();
  return query ? `/events?${query}` : '/events';
}

export async function fetchPublicEvents(
  client: ApiClient,
  params: PublicEventsParams,
  signal?: AbortSignal,
): Promise<PublicEventsListResponseDto> {
  return client.request<PublicEventsListResponseDto>(buildPublicEventsPath(params), {
    signal,
  });
}

export async function fetchEventDetail(
  client: ApiClient,
  eventId: string,
  signal?: AbortSignal,
): Promise<PublicEventItemDto> {
  return client.request<PublicEventItemDto>(`/events/${eventId}`, { signal });
}

export async function registerForEvent(
  client: ApiClient,
  eventId: string,
  idempotencyKey: string,
): Promise<RegistrationSummaryDto> {
  return client.request<RegistrationSummaryDto>(`/events/${eventId}/registrations`, {
    method: 'POST',
    idempotencyKey,
  });
}

export async function cancelMyRegistration(
  client: ApiClient,
  eventId: string,
  idempotencyKey: string,
): Promise<RegistrationSummaryDto> {
  return client.request<RegistrationSummaryDto>(`/events/${eventId}/registrations/me`, {
    method: 'DELETE',
    idempotencyKey,
  });
}

export async function fetchMyRegistrations(
  client: ApiClient,
  signal?: AbortSignal,
): Promise<StudentRegistrationsListResponseDto> {
  return client.request<StudentRegistrationsListResponseDto>('/registrations/me', { signal });
}

export function usePublicEventsQuery(params: PublicEventsParams) {
  const client = useApiClient();

  return useQuery({
    queryKey: queryKeys.events.catalog(params),
    queryFn: ({ signal }) => fetchPublicEvents(client, params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useEventDetailQuery(eventId: string | undefined) {
  const client = useApiClient();

  return useQuery({
    queryKey: queryKeys.events.detail(eventId ?? ''),
    queryFn: ({ signal }) => fetchEventDetail(client, eventId ?? '', signal),
    enabled: Boolean(eventId),
  });
}

export function useMyRegistrationsQuery() {
  const client = useApiClient();

  return useQuery({
    queryKey: queryKeys.registrations.mine(),
    queryFn: ({ signal }) => fetchMyRegistrations(client, signal),
  });
}

export function useRegisterForEventMutation() {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventId, idempotencyKey }: { eventId: string; idempotencyKey: string }) =>
      registerForEvent(client, eventId, idempotencyKey),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.events.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.registrations.all }),
      ]);
    },
  });
}

export function useCancelRegistrationMutation() {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventId, idempotencyKey }: { eventId: string; idempotencyKey: string }) =>
      cancelMyRegistration(client, eventId, idempotencyKey),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.events.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.registrations.all }),
      ]);
    },
  });
}
