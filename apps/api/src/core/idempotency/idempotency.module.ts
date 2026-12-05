import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { IdempotencyInterceptor } from './idempotency.interceptor.js';

/**
 * Global idempotency infrastructure registering `IdempotencyInterceptor` for `@Idempotent()` routes.
 */
@Module({
  providers: [
    IdempotencyInterceptor,
    {
      provide: APP_INTERCEPTOR,
      useExisting: IdempotencyInterceptor,
    },
  ],
  exports: [IdempotencyInterceptor],
})
export class IdempotencyModule {}
