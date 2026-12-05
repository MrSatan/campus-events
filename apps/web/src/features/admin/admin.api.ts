import type {
  AdminUsersListResponseDto,
  AuthUserDto,
  Role,
  UpdateUserRoleDto,
} from '@campus-events/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../../lib/api-client';
import { queryKeys } from '../../lib/query-keys';
import { useApiClient } from '../../providers/ApiClientProvider';

export interface AdminUsersParams {
  search?: string;
  role?: Role;
  page?: number;
  limit?: number;
}

export function buildAdminUsersPath(params: AdminUsersParams): string {
  const searchParams = new URLSearchParams();
  const trimmed = params.search?.trim();
  if (trimmed) {
    searchParams.set('search', trimmed);
  }
  if (params.role) {
    searchParams.set('role', params.role);
  }
  if (params.page && params.page > 1) {
    searchParams.set('page', String(params.page));
  }
  if (params.limit && params.limit !== 20) {
    searchParams.set('limit', String(params.limit));
  }

  const query = searchParams.toString();
  return query ? `/admin/users?${query}` : '/admin/users';
}

export async function fetchAdminUsers(
  client: ApiClient,
  params: AdminUsersParams,
  signal?: AbortSignal,
): Promise<AdminUsersListResponseDto> {
  return client.request<AdminUsersListResponseDto>(buildAdminUsersPath(params), { signal });
}

export async function updateUserRole(
  client: ApiClient,
  userId: string,
  dto: UpdateUserRoleDto,
  idempotencyKey: string,
): Promise<AuthUserDto> {
  return client.request<AuthUserDto>(`/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: dto,
    idempotencyKey,
  });
}

export function useAdminUsersQuery(params: AdminUsersParams) {
  const client = useApiClient();

  return useQuery({
    queryKey: queryKeys.admin.users(params),
    queryFn: ({ signal }) => fetchAdminUsers(client, params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useUpdateUserRoleMutation() {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      dto,
      idempotencyKey,
    }: {
      userId: string;
      dto: UpdateUserRoleDto;
      idempotencyKey: string;
    }) => updateUserRole(client, userId, dto, idempotencyKey),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
    },
  });
}
