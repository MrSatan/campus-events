import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AppConfigModule } from './core/config/app-config.module.js';
import { IdempotencyModule } from './core/idempotency/idempotency.module.js';
import { PrismaModule } from './core/prisma/prisma.module.js';
import { RedisModule } from './core/redis/redis.module.js';
import { AppThrottlerGuard } from './core/throttler/app-throttler.guard.js';
import { CoreThrottlerModule } from './core/throttler/core-throttler.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { EventsModule } from './modules/events/events.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { RegistrationsModule } from './modules/registrations/registrations.module.js';
import { UsersModule } from './modules/users/users.module.js';

/**
 * Root NestJS application module composing global infrastructure and feature modules.
 */
@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    RedisModule,
    CoreThrottlerModule,
    IdempotencyModule,
    HealthModule,
    UsersModule,
    AuthModule,
    EventsModule,
    RegistrationsModule,
    AdminModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AppThrottlerGuard,
    },
  ],
})
export class AppModule {}
