import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import { HttpExceptionFilter } from '../filters/http-exception.filter.js';
import { createValidationPipe } from '../pipes/validation.pipe.js';

/**
 * Applies shared HTTP configuration (global `/api` prefix, CORS, cookies, pipes, filters, shutdown hooks)
 * so both `main.ts` and integration/smoke tests share identical runtime behavior.
 */
export function configureApp(app: INestApplication): void {
  const configService = app.get(ConfigService);
  const rawCorsOrigin = configService.get<string>('CORS_ORIGIN') ?? 'http://localhost:5173';
  const allowedOrigins = rawCorsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.enableCors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true,
  });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();
}
