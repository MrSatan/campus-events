import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../core/prisma/prisma.service.js';
import type { IRedisService } from '../../../core/redis/redis.interface.js';
import { PostgresHealthIndicator } from './postgres.health-indicator.js';
import { RedisHealthIndicator } from './redis.health-indicator.js';

describe('Health Indicators', () => {
  it('PostgresHealthIndicator reports up on ping and down on failure', async () => {
    const prismaMock = {
      ping: vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('DB down')),
    } as unknown as PrismaService;

    const indicator = new PostgresHealthIndicator(prismaMock);

    await expect(indicator.check()).resolves.toEqual({ name: 'db', status: 'up' });
    await expect(indicator.check()).resolves.toEqual({
      name: 'db',
      status: 'down',
      error: 'DB down',
    });
  });

  it('RedisHealthIndicator reports up on PONG and down on unexpected reply or error', async () => {
    const redisMock = {
      ping: vi
        .fn()
        .mockResolvedValueOnce('PONG')
        .mockResolvedValueOnce('LOADING')
        .mockRejectedValueOnce(new Error('Connection refused')),
    } as unknown as IRedisService;

    const indicator = new RedisHealthIndicator(redisMock);

    await expect(indicator.check()).resolves.toEqual({ name: 'redis', status: 'up' });
    await expect(indicator.check()).resolves.toMatchObject({ name: 'redis', status: 'down' });
    await expect(indicator.check()).resolves.toEqual({
      name: 'redis',
      status: 'down',
      error: 'Connection refused',
    });
  });
});
