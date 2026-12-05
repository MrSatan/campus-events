import { Throttle } from '@nestjs/throttler';

export const THROTTLE_TTL_MS = 60_000;
export const THROTTLE_DEFAULT_LIMIT = 100;
export const THROTTLE_AUTH_LIMIT = 10;
export const THROTTLE_WRITE_LIMIT = 20;

/**
 * Strict rate limit preset (10 req / 60s) for authentication endpoints (`/auth/register`, `/auth/login`).
 */
export const ThrottleAuth = (): MethodDecorator & ClassDecorator =>
  Throttle({ default: { limit: THROTTLE_AUTH_LIMIT, ttl: THROTTLE_TTL_MS } });

/**
 * Write rate limit preset (20 req / 60s) for sensitive mutating endpoints and token refresh.
 */
export const ThrottleWrite = (): MethodDecorator & ClassDecorator =>
  Throttle({ default: { limit: THROTTLE_WRITE_LIMIT, ttl: THROTTLE_TTL_MS } });
