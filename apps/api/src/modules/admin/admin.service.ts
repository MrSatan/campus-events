import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  ErrorCode,
  type AdminUsersListResponseDto,
  type AdminUsersQueryDto,
  type AuthUserDto,
  type Role,
} from '@campus-events/shared';
import { toAuthUserDto } from '../users/users.mapper.js';
import { USERS_REPOSITORY, type IUsersRepository } from '../users/users.repository.interface.js';

/**
 * Administrative domain service for user listing, KPI stats, and role management.
 */
@Injectable()
export class AdminService {
  constructor(@Inject(USERS_REPOSITORY) private readonly usersRepository: IUsersRepository) {}

  async listUsers(query: AdminUsersQueryDto): Promise<AdminUsersListResponseDto> {
    const [paginated, stats] = await Promise.all([
      this.usersRepository.findManyPaginated(query),
      this.usersRepository.getSystemStats(new Date()),
    ]);

    return {
      items: paginated.items.map(toAuthUserDto),
      meta: {
        total: paginated.total,
        page: paginated.page,
        limit: paginated.limit,
        totalPages: Math.max(1, Math.ceil(paginated.total / paginated.limit)),
      },
      stats,
    };
  }

  async updateUserRole(actorId: string, targetUserId: string, newRole: Role): Promise<AuthUserDto> {
    if (actorId === targetUserId) {
      throw new ConflictException({
        code: ErrorCode.CANNOT_CHANGE_OWN_ROLE,
        message: 'امکان تغییر نقش حساب کاربری خودتان وجود ندارد.',
      });
    }

    const updated = await this.usersRepository.updateRole(targetUserId, newRole);
    if (!updated) {
      throw new NotFoundException({
        code: ErrorCode.USER_NOT_FOUND,
        message: 'کاربر مورد نظر یافت نشد.',
      });
    }

    return toAuthUserDto(updated);
  }
}
