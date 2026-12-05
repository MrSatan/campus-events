/**
 * Injection token for the underlying `ioredis` client instance.
 */
export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

/**
 * Injection token for the high-level `IRedisService` facade.
 */
export const REDIS_SERVICE = Symbol('REDIS_SERVICE');
