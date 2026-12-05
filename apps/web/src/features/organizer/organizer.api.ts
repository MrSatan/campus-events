import type {
  CreateEventDto,
  EventDto,
  EventParticipantsResponseDto,
  OrganizerEventsListResponseDto,
  UpdateEventDto,
} from '@campus-events/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../../lib/api-client';
import { queryKeys } from '../../lib/query-keys';
import { useApiClient } from '../../providers/ApiClientProvider';

export async function fetchOrganizerEvents(
  client: ApiClient,
  signal?: AbortSignal,
): Promise<OrganizerEventsListResponseDto> {
  return client.request<OrganizerEventsListResponseDto>('/events/mine', { signal });
}

export async function fetchEventParticipants(
  client: ApiClient,
  eventId: string,
  signal?: AbortSignal,
): Promise<EventParticipantsResponseDto> {
  return client.request<EventParticipantsResponseDto>(`/events/${eventId}/participants`, {
    signal,
  });
}

export async function createOrganizerEvent(
  client: ApiClient,
  dto: CreateEventDto,
  idempotencyKey: string,
): Promise<EventDto> {
  return client.request<EventDto>('/events', {
    method: 'POST',
    body: dto,
    idempotencyKey,
  });
}

export async function updateOrganizerEvent(
  client: ApiClient,
  eventId: string,
  dto: UpdateEventDto,
  idempotencyKey: string,
): Promise<EventDto> {
  return client.request<EventDto>(`/events/${eventId}`, {
    method: 'PATCH',
    body: dto,
    idempotencyKey,
  });
}

export async function cancelOrganizerEvent(
  client: ApiClient,
  eventId: string,
  idempotencyKey: string,
): Promise<EventDto> {
  return client.request<EventDto>(`/events/${eventId}/cancel`, {
    method: 'PATCH',
    idempotencyKey,
  });
}

export function useOrganizerEventsQuery() {
  const client = useApiClient();

  return useQuery({
    queryKey: queryKeys.events.mine(),
    queryFn: ({ signal }) => fetchOrganizerEvents(client, signal),
  });
}

export function useEventParticipantsQuery(eventId: string | undefined) {
  const client = useApiClient();

  return useQuery({
    queryKey: queryKeys.events.participants(eventId ?? ''),
    queryFn: ({ signal }) => fetchEventParticipants(client, eventId ?? '', signal),
    enabled: Boolean(eventId),
  });
}

export function useCreateEventMutation() {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ dto, idempotencyKey }: { dto: CreateEventDto; idempotencyKey: string }) =>
      createOrganizerEvent(client, dto, idempotencyKey),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.events.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.all }),
      ]);
    },
  });
}

export function useUpdateEventMutation() {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      eventId,
      dto,
      idempotencyKey,
    }: {
      eventId: string;
      dto: UpdateEventDto;
      idempotencyKey: string;
    }) => updateOrganizerEvent(client, eventId, dto, idempotencyKey),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.events.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.registrations.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.all }),
      ]);
    },
  });
}

export function useCancelEventMutation() {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventId, idempotencyKey }: { eventId: string; idempotencyKey: string }) =>
      cancelOrganizerEvent(client, eventId, idempotencyKey),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.events.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.registrations.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.all }),
      ]);
    },
  });
}
