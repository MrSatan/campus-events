import { Module } from '@nestjs/common';
import { AppConfigModule } from './core/config/app-config.module.js';
import { PrismaModule } from './core/prisma/prisma.module.js';
import { RedisModule } from './core/redis/redis.module.js';
import { HealthModule } from './modules/health/health.module.js';

/**
 * Root NestJS application module composing global infrastructure and feature modules.
 */
@Module({
  imports: [AppConfigModule, PrismaModule, RedisModule, HealthModule],
})
export class AppModule {}
