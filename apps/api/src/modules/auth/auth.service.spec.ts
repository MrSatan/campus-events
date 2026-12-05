import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ErrorCode, Role } from '@campus-events/shared';
import { describe, expect, it, vi } from 'vitest';
import { EmailAlreadyExistsError } from '../../common/errors/domain.errors.js';
import type { IRedisService } from '../../core/redis/redis.interface.js';
import type { IUsersRepository, PublicUserRecord } from '../users/users.repository.interface.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

function createConfigService(): ConfigService {
  const values: Record<string, string> = {
    JWT_ACCESS_SECRET: 'unit_test_access_secret_minimum_32_characters',
    JWT_REFRESH_SECRET: 'unit_test_refresh_secret_minimum_32_characters',
    JWT_ACCESS_TTL: '15m',
    JWT_REFRESH_TTL: '7d',
  };
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService;
}

describe('AuthService & TokenService', () => {
  const sampleUser: PublicUserRecord = {
    id: '00000000-0000-4000-8000-000000000101',
    email: 'student@campus.local',
    fullName: 'دانشجوی نمونه',
    role: Role.STUDENT,
    createdAt: new Date('2026-12-01T10:00:00.000Z'),
    updatedAt: new Date('2026-12-01T10:00:00.000Z'),
  };

  it('register forces STUDENT role and rejects duplicate emails with 409', async () => {
    const usersRepo: IUsersRepository = {
      findById: vi.fn(),
      findByEmail: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
      create: vi
        .fn()
        .mockResolvedValueOnce(sampleUser)
        .mockRejectedValueOnce(new EmailAlreadyExistsError(sampleUser.email)),
      updateRole: vi.fn(),
      findManyPaginated: vi.fn(),
      getSystemStats: vi.fn(),
    };
    const redis = {
      get: vi.fn().mockResolvedValue(null),
      getDel: vi.fn(),
      set: vi.fn().mockResolvedValue('OK'),
      setNxEx: vi.fn(),
      del: vi.fn(),
      incr: vi.fn(),
      evalScript: vi.fn(),
      ping: vi.fn(),
    } as unknown as IRedisService;

    const tokenService = new TokenService(new JwtService(), createConfigService(), redis);
    const authService = new AuthService(usersRepo, new PasswordService(), tokenService);

    const session = await authService.register({
      fullName: 'دانشجوی نمونه',
      email: 'student@campus.local',
      password: 'Password@123',
    });

    expect(usersRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ role: Role.STUDENT, email: 'student@campus.local' }),
    );
    expect(session.user.role).toBe(Role.STUDENT);
    expect('passwordHash' in session.user).toBe(false);

    await expect(
      authService.register({
        fullName: 'دانشجوی نمونه',
        email: 'student@campus.local',
        password: 'Password@123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects wrong password and blocklisted access tokens after logout', async () => {
    const passwordService = new PasswordService();
    const passwordHash = await passwordService.hashPassword('Correct@123');
    const usersRepo: IUsersRepository = {
      findById: vi.fn().mockResolvedValue(sampleUser),
      findByEmail: vi.fn().mockResolvedValue({ ...sampleUser, passwordHash }),
      create: vi.fn(),
      updateRole: vi.fn(),
      findManyPaginated: vi.fn(),
      getSystemStats: vi.fn(),
    };
    const blocklisted = new Set<string>();
    const redis = {
      get: vi.fn((key: string) => Promise.resolve(blocklisted.has(key) ? '1' : null)),
      getDel: vi.fn().mockResolvedValue(null),
      set: vi.fn((key: string, value: string) => {
        if (key.startsWith('auth:bl:')) {
          blocklisted.add(key);
        }
        return Promise.resolve(value ? 'OK' : null);
      }),
      setNxEx: vi.fn(),
      del: vi.fn().mockResolvedValue(1),
      incr: vi.fn(),
      evalScript: vi.fn(),
      ping: vi.fn(),
    } as unknown as IRedisService;

    const tokenService = new TokenService(new JwtService(), createConfigService(), redis);
    const authService = new AuthService(usersRepo, passwordService, tokenService);

    await expect(
      authService.login({ email: sampleUser.email, password: 'WrongPassword' }),
    ).rejects.toThrow(UnauthorizedException);

    const session = await authService.login({
      email: sampleUser.email,
      password: 'Correct@123',
    });
    const verified = await tokenService.verifyAccessToken(session.accessToken);
    expect(verified.id).toBe(sampleUser.id);

    await authService.logout(verified, session.refreshToken);

    try {
      await tokenService.verifyAccessToken(session.accessToken);
      throw new Error('Expected verifyAccessToken to fail after logout');
    } catch (error) {
      expect(error).toBeInstanceOf(UnauthorizedException);
      const response = (error as UnauthorizedException).getResponse() as { code: string };
      expect(response.code).toBe(ErrorCode.TOKEN_REVOKED);
    }
  });
});
