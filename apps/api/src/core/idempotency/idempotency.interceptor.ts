import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  UnprocessableEntityException,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode, idempotencyKeySchema } from '@campus-events/shared';
import type { Request, Response } from 'express';
import { from, of, type Observable } from 'rxjs';
import { catchError, concatMap } from 'rxjs/operators';
import type { RequestWithUser } from '../../common/types/authenticated-user.type.js';
import { stableStringify } from '../../common/utils/stable-stringify.util.js';
import { REDIS_SERVICE } from '../redis/redis.constants.js';
import type { IRedisService } from '../redis/redis.interface.js';
import { IDEMPOTENCY_OPTIONS_KEY, type IdempotencyOptions } from './idempotent.decorator.js';

const IN_PROGRESS_TTL_SECONDS = 30;
const COMPLETED_TTL_SECONDS = 24 * 60 * 60;

interface IdempotencyInProgressRecord {
  state: 'IN_PROGRESS';
  hash: string;
}

interface IdempotencyCompletedRecord {
  state: 'COMPLETED';
  hash: string;
  status: number;
  body: unknown;
  isError: boolean;
}

type IdempotencyStoredRecord = IdempotencyInProgressRecord | IdempotencyCompletedRecord;

function computeRequestHash(request: Request): string {
  const fingerprint = stableStringify({
    params: request.params ?? {},
    query: request.query ?? {},
    body: request.body ?? null,
  });
  return createHash('sha256').update(fingerprint).digest('hex');
}

function buildRedisKey(request: Request & RequestWithUser, idempotencyKey: string): string {
  const userScope = request.user?.id ?? 'anonymous';
  const routePath = `${request.baseUrl ?? ''}${resolveRoutePath(request)}`;
  return `idemp:${userScope}:${request.method.toUpperCase()}:${routePath}:${idempotencyKey}`;
}

function resolveRoutePath(request: Request): string {
  const route = request.route as { path?: unknown } | undefined;
  if (route && typeof route.path === 'string') {
    return route.path;
  }
  return request.path ?? '';
}

function parseStoredRecord(raw: string): IdempotencyStoredRecord | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const candidate = parsed as Partial<IdempotencyStoredRecord>;
    if (typeof candidate.hash !== 'string') {
      return null;
    }
    if (candidate.state === 'IN_PROGRESS') {
      return { state: 'IN_PROGRESS', hash: candidate.hash };
    }
    if (candidate.state === 'COMPLETED' && typeof candidate.status === 'number') {
      return {
        state: 'COMPLETED',
        hash: candidate.hash,
        status: candidate.status,
        body: candidate.body ?? null,
        isError: candidate.isError === true,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Enforces Redis-backed request idempotency for endpoints annotated with `@Idempotent()`.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    @Inject(REDIS_SERVICE) private readonly redisService: IRedisService,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const options = this.reflector.getAllAndOverride<IdempotencyOptions | undefined>(
      IDEMPOTENCY_OPTIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!options) {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<Request & RequestWithUser>();
    const response = http.getResponse<Response>();

    const rawHeader = request.headers['idempotency-key'];
    if (rawHeader === undefined) {
      if (options.required) {
        throw new BadRequestException({
          code: ErrorCode.INVALID_IDEMPOTENCY_KEY,
          message: 'هدر Idempotency-Key برای این عملیات الزامی است.',
        });
      }
      return next.handle();
    }

    if (Array.isArray(rawHeader)) {
      throw new BadRequestException({
        code: ErrorCode.INVALID_IDEMPOTENCY_KEY,
        message: 'هدر Idempotency-Key نباید بیش از یک مقدار داشته باشد.',
      });
    }

    const parsedKey = idempotencyKeySchema.safeParse(rawHeader);
    if (!parsedKey.success) {
      throw new BadRequestException({
        code: ErrorCode.INVALID_IDEMPOTENCY_KEY,
        message: parsedKey.error.issues[0]?.message ?? 'فرمت کلید یکتایی معتبر نیست.',
      });
    }

    const payloadHash = computeRequestHash(request);
    const redisKey = buildRedisKey(request, parsedKey.data);
    const inProgressPayload: IdempotencyInProgressRecord = {
      state: 'IN_PROGRESS',
      hash: payloadHash,
    };

    const lockAcquired = await this.redisService.setNxEx(
      redisKey,
      JSON.stringify(inProgressPayload),
      IN_PROGRESS_TTL_SECONDS,
    );

    if (!lockAcquired) {
      return this.handleExistingKey(redisKey, payloadHash, response);
    }

    return next.handle().pipe(
      concatMap(async (body) => {
        const completedPayload: IdempotencyCompletedRecord = {
          state: 'COMPLETED',
          hash: payloadHash,
          status: response.statusCode,
          body: body ?? null,
          isError: false,
        };
        await this.redisService.set(
          redisKey,
          JSON.stringify(completedPayload),
          COMPLETED_TTL_SECONDS,
        );
        return body;
      }),
      catchError((error: unknown) => from(this.handleExecutionError(redisKey, payloadHash, error))),
    );
  }

  private async handleExistingKey(
    redisKey: string,
    payloadHash: string,
    response: Response,
  ): Promise<Observable<unknown>> {
    const rawExisting = await this.redisService.get(redisKey);
    const existing = rawExisting ? parseStoredRecord(rawExisting) : null;

    if (!existing) {
      throw new ConflictException({
        code: ErrorCode.IDEMPOTENCY_IN_PROGRESS,
        message: 'درخواست مشابه در حال پردازش است. لطفاً دوباره تلاش کنید.',
      });
    }

    if (existing.hash !== payloadHash) {
      throw new UnprocessableEntityException({
        code: ErrorCode.IDEMPOTENCY_PAYLOAD_MISMATCH,
        message: 'این کلید یکتایی قبلاً برای درخواست متفاوتی استفاده شده است.',
      });
    }

    if (existing.state === 'IN_PROGRESS') {
      throw new ConflictException({
        code: ErrorCode.IDEMPOTENCY_IN_PROGRESS,
        message: 'درخواست قبلی هنوز در حال پردازش است.',
      });
    }

    response.setHeader('Idempotent-Replayed', 'true');
    if (existing.isError) {
      const errorResponse =
        typeof existing.body === 'string' ||
        (typeof existing.body === 'object' && existing.body !== null)
          ? existing.body
          : 'درخواست با خطا مواجه شد.';
      throw new HttpException(errorResponse, existing.status);
    }

    return of(existing.body);
  }

  private async handleExecutionError(
    redisKey: string,
    payloadHash: string,
    error: unknown,
  ): Promise<never> {
    if (error instanceof HttpException) {
      const status = error.getStatus();
      if (status >= 400 && status < 500) {
        const completedError: IdempotencyCompletedRecord = {
          state: 'COMPLETED',
          hash: payloadHash,
          status,
          body: error.getResponse(),
          isError: true,
        };
        await this.redisService
          .set(redisKey, JSON.stringify(completedError), COMPLETED_TTL_SECONDS)
          .catch(() => null);
        throw error;
      }
    }

    await this.redisService.del(redisKey).catch(() => 0);
    throw error;
  }
}
