import { ConflictException, NotFoundException } from '@nestjs/common';
import { Role } from '@campus-events/shared';
import { describe, expect, it, vi } from 'vitest';
import type { IUsersRepository } from '../users/users.repository.interface.js';
import { AdminService } from './admin.service.js';

describe('AdminService', () => {
  it('blocks self-role-change with 409 and missing target user with 404', async () => {
    const usersRepo: IUsersRepository = {
      findById: vi.fn(),
      findByEmail: vi.fn(),
      create: vi.fn(),
      updateRole: vi
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 'target-1',
          email: 'student@campus.local',
          fullName: 'دانشجو',
          role: Role.ORGANIZER,
          createdAt: new Date('2026-12-01T10:00:00.000Z'),
          updatedAt: new Date('2026-12-01T10:00:00.000Z'),
        }),
      findManyPaginated: vi.fn().mockResolvedValue({
        items: [],
        total: 25,
        page: 1,
        limit: 10,
      }),
      getSystemStats: vi.fn().mockResolvedValue({
        totalUsers: 25,
        totalOrganizers: 4,
        upcomingEvents: 6,
      }),
    };

    const service = new AdminService(usersRepo);

    await expect(service.updateUserRole('admin-1', 'admin-1', Role.STUDENT)).rejects.toThrow(
      ConflictException,
    );
    await expect(service.updateUserRole('admin-1', 'missing-user', Role.ORGANIZER)).rejects.toThrow(
      NotFoundException,
    );

    const updated = await service.updateUserRole('admin-1', 'target-1', Role.ORGANIZER);
    expect(updated.role).toBe(Role.ORGANIZER);

    const list = await service.listUsers({ page: 1, limit: 10 });
    expect(list.meta.totalPages).toBe(3);
    expect(list.stats).toEqual({
      totalUsers: 25,
      totalOrganizers: 4,
      upcomingEvents: 6,
    });
  });
});
