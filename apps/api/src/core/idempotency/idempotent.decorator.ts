import { SetMetadata } from '@nestjs/common';

export const IDEMPOTENCY_OPTIONS_KEY = 'idempotency:options';

export interface IdempotencyOptions {
  /**
   * When `true`, requests without an `Idempotency-Key` header are rejected with `400`.
   * Defaults to `false` (header is enforced and replayed whenever provided).
   */
  required?: boolean;
}

/**
 * Enables Redis-backed `IdempotencyInterceptor` deduplication and response replay on a route handler.
 */
export const Idempotent = (options: IdempotencyOptions = {}): MethodDecorator =>
  SetMetadata(IDEMPOTENCY_OPTIONS_KEY, options);
