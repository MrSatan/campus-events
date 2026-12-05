import { Injectable } from '@nestjs/common';
import type { Role } from '@campus-events/shared';
import { EmailAlreadyExistsError } from '../../common/errors/domain.errors.js';
import type { PaginatedResult } from '../../common/repositories/pagination.interface.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import type { TransactionContext } from '../../core/prisma/transaction.interface.js';
import {
  EventStatus as PrismaEventStatus,
  Prisma,
  Role as PrismaRole,
} from '../../generated/prisma/client.js';
import type {
  AdminSystemStats,
  CreateUserInput,
  IUsersRepository,
  ListUsersQuery,
  PublicUserRecord,
  UserRecord,
} from './users.repository.interface.js';

const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} as const;

const USER_WITH_PASSWORD_SELECT = {
  ...PUBLIC_USER_SELECT,
  passwordHash: true,
} as const;

type SelectedPublicUser = Prisma.UserGetPayload<{ select: typeof PUBLIC_USER_SELECT }>;
type SelectedUserWithPassword = Prisma.UserGetPayload<{
  select: typeof USER_WITH_PASSWORD_SELECT;
}>;

function toSharedRole(role: PrismaRole): Role {
  return role;
}

function toPrismaRole(role: Role): PrismaRole {
  return role;
}

function mapPublicUser(row: SelectedPublicUser): PublicUserRecord {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    role: toSharedRole(row.role),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapUserWithPassword(row: SelectedUserWithPassword): UserRecord {
  return {
    ...mapPublicUser(row),
    passwordHash: row.passwordHash,
  };
}

/**
 * Prisma 7 implementation of `IUsersRepository`.
 * Explicitly selects columns so `passwordHash` is returned only by `findByEmail`.
 */
@Injectable()
export class PrismaUsersRepository implements IUsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  private client(tx?: TransactionContext): PrismaService | TransactionContext {
    return tx ?? this.prisma;
  }

  async findById(id: string, tx?: TransactionContext): Promise<PublicUserRecord | null> {
    const row = await this.client(tx).user.findUnique({
      where: { id },
      select: PUBLIC_USER_SELECT,
    });
    return row ? mapPublicUser(row) : null;
  }

  async findByEmail(email: string, tx?: TransactionContext): Promise<UserRecord | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const row = await this.client(tx).user.findUnique({
      where: { email: normalizedEmail },
      select: USER_WITH_PASSWORD_SELECT,
    });
    return row ? mapUserWithPassword(row) : null;
  }

  async create(input: CreateUserInput, tx?: TransactionContext): Promise<PublicUserRecord> {
    const normalizedEmail = input.email.trim().toLowerCase();
    try {
      const created = await this.client(tx).user.create({
        data: {
          email: normalizedEmail,
          fullName: input.fullName.trim(),
          passwordHash: input.passwordHash,
          role: toPrismaRole(input.role),
        },
        select: PUBLIC_USER_SELECT,
      });
      return mapPublicUser(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new EmailAlreadyExistsError(normalizedEmail);
      }
      throw error;
    }
  }

  async updateRole(
    userId: string,
    role: Role,
    tx?: TransactionContext,
  ): Promise<PublicUserRecord | null> {
    try {
      const updated = await this.client(tx).user.update({
        where: { id: userId },
        data: { role: toPrismaRole(role) },
        select: PUBLIC_USER_SELECT,
      });
      return mapPublicUser(updated);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  }

  async findManyPaginated(query: ListUsersQuery): Promise<PaginatedResult<PublicUserRecord>> {
    const search = query.search?.trim();
    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: toPrismaRole(query.role) } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: PUBLIC_USER_SELECT,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: rows.map(mapPublicUser),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async getSystemStats(now: Date): Promise<AdminSystemStats> {
    const [roleGroups, upcomingEvents] = await Promise.all([
      this.prisma.user.groupBy({
        by: ['role'],
        _count: { _all: true },
      }),
      this.prisma.event.count({
        where: {
          status: PrismaEventStatus.PUBLISHED,
          startsAt: { gt: now },
        },
      }),
    ]);

    let totalUsers = 0;
    let totalOrganizers = 0;

    for (const group of roleGroups) {
      totalUsers += group._count._all;
      if (group.role === PrismaRole.ORGANIZER) {
        totalOrganizers = group._count._all;
      }
    }

    return {
      totalUsers,
      totalOrganizers,
      upcomingEvents,
    };
  }
}
