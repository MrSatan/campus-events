import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@campus-events/shared';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedUser, RequestWithUser } from '../types/authenticated-user.type.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard.js';
import { RolesGuard } from './roles.guard.js';
import type { IAccessTokenVerifier } from './token-verifier.interface.js';

function createMockContext(
  request: { headers?: Record<string, string | undefined> } & RequestWithUser,
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => (() => undefined) as unknown,
    getClass: () => (() => undefined) as unknown,
  } as unknown as ExecutionContext;
}

describe('Auth & RBAC Guards', () => {
  const sampleUser: AuthenticatedUser = {
    id: 'user-1',
    email: 'student@campus.local',
    role: Role.STUDENT,
    jti: 'jti-1',
    exp: Math.floor(Date.now() / 1000) + 900,
  };

  it('JwtAuthGuard rejects missing/malformed Bearer headers and attaches verified user', async () => {
    const verifier: IAccessTokenVerifier = {
      verifyAccessToken: vi.fn().mockResolvedValue(sampleUser),
    };
    const guard = new JwtAuthGuard(verifier);

    await expect(guard.canActivate(createMockContext({ headers: {} }))).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(
      guard.canActivate(createMockContext({ headers: { authorization: 'Basic abc' } })),
    ).rejects.toThrow(UnauthorizedException);

    const request: { headers: Record<string, string> } & RequestWithUser = {
      headers: { authorization: 'Bearer valid-jwt' },
    };
    await expect(guard.canActivate(createMockContext(request))).resolves.toBe(true);
    expect(request.user).toEqual(sampleUser);
  });

  it('OptionalJwtAuthGuard passes anonymous requests and rejects malformed tokens', async () => {
    const verifier: IAccessTokenVerifier = {
      verifyAccessToken: vi.fn().mockResolvedValue(sampleUser),
    };
    const guard = new OptionalJwtAuthGuard(verifier);

    const anonReq: { headers: Record<string, string | undefined> } & RequestWithUser = {
      headers: {},
    };
    await expect(guard.canActivate(createMockContext(anonReq))).resolves.toBe(true);
    expect(anonReq.user).toBeUndefined();

    await expect(
      guard.canActivate(createMockContext({ headers: { authorization: 'Bearer ' } })),
    ).rejects.toThrow(UnauthorizedException);

    const authReq: { headers: Record<string, string> } & RequestWithUser = {
      headers: { authorization: 'Bearer valid-jwt' },
    };
    await expect(guard.canActivate(createMockContext(authReq))).resolves.toBe(true);
    expect(authReq.user).toEqual(sampleUser);
  });

  it('RolesGuard enforces @Roles metadata strictly on server side', () => {
    const reflector = {
      getAllAndOverride: vi.fn(),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    vi.mocked(reflector.getAllAndOverride).mockReturnValueOnce(undefined);
    expect(guard.canActivate(createMockContext({}))).toBe(true);

    vi.mocked(reflector.getAllAndOverride).mockReturnValueOnce([Role.ADMIN]);
    expect(() => guard.canActivate(createMockContext({}))).toThrow(UnauthorizedException);

    vi.mocked(reflector.getAllAndOverride).mockReturnValueOnce([Role.ADMIN]);
    expect(() => guard.canActivate(createMockContext({ user: sampleUser }))).toThrow(
      ForbiddenException,
    );

    vi.mocked(reflector.getAllAndOverride).mockReturnValueOnce([Role.STUDENT, Role.ADMIN]);
    expect(guard.canActivate(createMockContext({ user: sampleUser }))).toBe(true);
  });
});
