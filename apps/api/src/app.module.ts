import { Module } from '@nestjs/common';
import { AppConfigModule } from './core/config/app-config.module.js';
import { HealthModule } from './modules/health/health.module.js';

/**
 * Root NestJS application module composing global infrastructure and feature modules.
 */
@Module({
  imports: [AppConfigModule, HealthModule],
})
export class AppModule {}
