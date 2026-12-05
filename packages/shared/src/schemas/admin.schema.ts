import { z } from 'zod';
import { roleSchema } from '../enums/domain-enums.js';
import type { AuthUserDto } from './auth.schema.js';

/**
 * Query parameters for listing users in the Admin panel (`GET /api/admin/users`).
 */
export const adminUsersQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  role: roleSchema.optional(),
  page: z.coerce.number().int().min(1, { error: 'شماره صفحه باید حداقل ۱ باشد.' }).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, { error: 'تعداد در هر صفحه باید حداقل ۱ باشد.' })
    .max(100, { error: 'حداکثر تعداد در هر صفحه ۱۰۰ مورد است.' })
    .default(20),
});

/**
 * Payload schema for updating a user's single role (`PATCH /api/admin/users/:id/role`).
 */
export const updateUserRoleSchema = z.object({
  role: roleSchema,
});

/**
 * Route parameter schema validating user UUIDs.
 */
export const userIdParamSchema = z.object({
  id: z.uuid({ error: 'شناسه کاربر معتبر نیست.' }),
});

export type AdminUsersQueryDto = z.infer<typeof adminUsersQuerySchema>;
export type UpdateUserRoleDto = z.infer<typeof updateUserRoleSchema>;
export type UserIdParamDto = z.infer<typeof userIdParamSchema>;

/**
 * Pagination metadata included in list responses.
 */
export interface PaginationMetaDto {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * System-wide KPI summary returned with `GET /api/admin/users`.
 */
export interface AdminSystemStatsDto {
  totalUsers: number;
  totalOrganizers: number;
  upcomingEvents: number;
}

/**
 * Paginated users + system stats payload returned by `GET /api/admin/users`.
 */
export interface AdminUsersListResponseDto {
  items: AuthUserDto[];
  meta: PaginationMetaDto;
  stats: AdminSystemStatsDto;
}
