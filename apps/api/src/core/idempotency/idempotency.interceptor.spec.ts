import {
  BadRequestException,
  ConflictException,
  HttpException,
  UnprocessableEntityException,
  type CallHandler,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { IRedisService } from '../redis/redis.interface.js';
import { IdempotencyInterceptor } from './idempotency.interceptor.js';

function createHttpContext(options: {
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  statusCode?: number;
  userId?: string;
}) {
  const responseHeaders = new Map<string, string>();
  const request = {
    method: 'PATCH',
    baseUrl: '',
    path: '/api/admin/users/u1/role',
    route: { path: '/api/admin/users/:id/role' },
    params: { id: 'u1' },
    query: {},
    body: options.body ?? { role: 'ORGANIZER' },
    headers: options.headers ?? {},
    user: options.userId ? { id: options.userId } : undefined,
  };
  const response = {
    statusCode: options.statusCode ?? 200,
    setHeader: vi.fn((name: string, value: string) => {
      responseHeaders.set(name, value);
    }),
  };

  const context = {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
    getHandler: () => (() => undefined) as unknown,
    getClass: () => (() => undefined) as unknown,
  } as unknown as ExecutionContext;

  return { context, response, responseHeaders };
}

describe('IdempotencyInterceptor', () => {
  it('rejects malformed Idempotency-Key headers and returns 409 when key is in flight', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue({ required: false }),
    } as unknown as Reflector;
    const redis = {
      setNxEx: vi.fn().mockResolvedValue(false),
      get: vi.fn(),
      set: vi.fn(),
      del: vi.fn(),
    } as unknown as IRedisService;

    const interceptor = new IdempotencyInterceptor(reflector, redis);
    const next: CallHandler = { handle: () => of({ ok: true }) };

    const badCtx = createHttpContext({ headers: { 'idempotency-key': 'too-short' } });
    await expect(interceptor.intercept(badCtx.context, next)).rejects.toThrow(BadRequestException);

    const validKey = '550e8400-e29b-41d4-a716-446655440000';
    const firstCtx = createHttpContext({
      headers: { 'idempotency-key': validKey },
      userId: 'admin-1',
    });

    vi.mocked(redis.setNxEx).mockResolvedValueOnce(true);
    const obs = await interceptor.intercept(firstCtx.context, next);
    await expect(lastValueFrom(obs)).resolves.toEqual({ ok: true });
    expect(redis.set).toHaveBeenCalledTimes(1);

    const storedJson = vi.mocked(redis.set).mock.calls[0]?.[1] as string;
    const storedHash = (JSON.parse(storedJson) as { hash: string }).hash;

    vi.mocked(redis.setNxEx).mockResolvedValueOnce(false);
    vi.mocked(redis.get).mockResolvedValueOnce(
      JSON.stringify({ state: 'IN_PROGRESS', hash: storedHash }),
    );
    await expect(interceptor.intercept(firstCtx.context, next)).rejects.toThrow(ConflictException);

    const mismatchCtx = createHttpContext({
      headers: { 'idempotency-key': validKey },
      userId: 'admin-1',
      body: { role: 'ADMIN' },
    });
    vi.mocked(redis.setNxEx).mockResolvedValueOnce(false);
    vi.mocked(redis.get).mockResolvedValueOnce(storedJson);
    await expect(interceptor.intercept(mismatchCtx.context, next)).rejects.toThrow(
      UnprocessableEntityException,
    );
  });

  it('deletes key on 5xx errors and caches deterministic 4xx exceptions for replay', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue({ required: false }),
    } as unknown as Reflector;
    const redis = {
      setNxEx: vi.fn().mockResolvedValue(true),
      get: vi.fn(),
      set: vi.fn().mockResolvedValue('OK'),
      del: vi.fn().mockResolvedValue(1),
    } as unknown as IRedisService;

    const interceptor = new IdempotencyInterceptor(reflector, redis);
    const validKey = '550e8400-e29b-41d4-a716-446655440001';
    const ctx = createHttpContext({ headers: { 'idempotency-key': validKey }, userId: 'admin-1' });

    const error500Obs = await interceptor.intercept(ctx.context, {
      handle: () => throwError(() => new Error('DB connection lost')),
    });
    await expect(lastValueFrom(error500Obs)).rejects.toThrow('DB connection lost');
    expect(redis.del).toHaveBeenCalledTimes(1);

    const error409Obs = await interceptor.intercept(ctx.context, {
      handle: () =>
        throwError(() => new ConflictException({ code: 'CANNOT_CHANGE_OWN_ROLE', message: 'err' })),
    });
    await expect(lastValueFrom(error409Obs)).rejects.toThrow(ConflictException);
    expect(redis.set).toHaveBeenCalledTimes(1);

    const savedError = vi.mocked(redis.set).mock.calls[0]?.[1] as string;
    vi.mocked(redis.setNxEx).mockResolvedValueOnce(false);
    vi.mocked(redis.get).mockResolvedValueOnce(savedError);
    const replayCtx = createHttpContext({
      headers: { 'idempotency-key': validKey },
      userId: 'admin-1',
    });
    try {
      await interceptor.intercept(replayCtx.context, { handle: () => of({}) });
      throw new Error('Expected replay to throw cached HttpException');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(409);
      expect((error as HttpException).getResponse()).toEqual({
        code: 'CANNOT_CHANGE_OWN_ROLE',
        message: 'err',
      });
    }
    expect(replayCtx.responseHeaders.get('Idempotent-Replayed')).toBe('true');
  });
});
