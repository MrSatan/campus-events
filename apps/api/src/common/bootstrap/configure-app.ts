import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import { HttpExceptionFilter } from '../filters/http-exception.filter.js';
import { createValidationPipe } from '../pipes/validation.pipe.js';

interface ExpressLikeInstance {
  set?: (setting: string, val: unknown) => void;
  disable?: (setting: string) => void;
}

/**
 * Resolves Express `trust proxy` configuration so rate limiting and client IP logging
 * use forwarded headers behind Nginx in production without enabling open spoofing in dev/test.
 */
export function resolveTrustProxySetting(
  rawTrustProxy: string | undefined,
  nodeEnv: string | undefined,
): boolean | number | string {
  const normalized = rawTrustProxy?.trim();
  if (!normalized) {
    return nodeEnv === 'production' ? 1 : false;
  }
  if (normalized === 'true') {
    return true;
  }
  if (normalized === 'false') {
    return false;
  }
  if (/^\d+$/.test(normalized)) {
    return Number.parseInt(normalized, 10);
  }
  return normalized;
}

/**
 * Applies shared HTTP configuration (global `/api` prefix, proxy trust, CORS, cookies, pipes, filters, shutdown hooks)
 * so both `main.ts` and integration/smoke tests share identical runtime behavior.
 */
export function configureApp(app: INestApplication): void {
  const configService = app.get(ConfigService);
  const nodeEnv = configService.get<string>('NODE_ENV');
  const trustProxySetting = resolveTrustProxySetting(
    configService.get<string>('TRUST_PROXY'),
    nodeEnv,
  );
  const rawCorsOrigin = configService.get<string>('CORS_ORIGIN') ?? 'http://localhost:5173';
  const allowedOrigins = rawCorsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const adapter = app.getHttpAdapter();
  if (adapter.getType() === 'express') {
    const expressApp = adapter.getInstance() as ExpressLikeInstance;
    expressApp.disable?.('x-powered-by');
    expressApp.set?.('trust proxy', trustProxySetting);
  }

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
