import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import {
  Role,
  adminUsersQuerySchema,
  updateUserRoleSchema,
  userIdParamSchema,
  type AdminUsersListResponseDto,
  type AdminUsersQueryDto,
  type AuthUserDto,
  type UpdateUserRoleDto,
  type UserIdParamDto,
} from '@campus-events/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import type { AuthenticatedUser } from '../../common/types/authenticated-user.type.js';
import { Idempotent } from '../../core/idempotency/idempotent.decorator.js';
import { ThrottleWrite } from '../../core/throttler/throttle-presets.js';
import { AdminService } from './admin.service.js';

/**
 * Admin-only endpoints for user directory inspection and single-role promotion/updates.
 */
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('users')
  listUsers(
    @Query({ schema: adminUsersQuerySchema }) query: AdminUsersQueryDto,
  ): Promise<AdminUsersListResponseDto> {
    return this.adminService.listUsers(query);
  }

  @Patch('users/:id/role')
  @Idempotent()
  @ThrottleWrite()
  updateUserRole(
    @Param({ schema: userIdParamSchema }) params: UserIdParamDto,
    @Body({ schema: updateUserRoleSchema }) dto: UpdateUserRoleDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<AuthUserDto> {
    return this.adminService.updateUserRole(actor.id, params.id, dto.role);
  }
}
