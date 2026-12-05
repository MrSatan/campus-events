import { describe, expect, it, vi } from 'vitest';
import type { Redis } from 'ioredis';
import { RedisService } from './redis.service.js';

interface MockRedisClient {
  status: string;
  on: ReturnType<typeof vi.fn>;
  connect: ReturnType<typeof vi.fn>;
  quit: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  get: ReturnType<typeof vi.fn>;
  getdel: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
  del: ReturnType<typeof vi.fn>;
  incr: ReturnType<typeof vi.fn>;
  eval: ReturnType<typeof vi.fn>;
  ping: ReturnType<typeof vi.fn>;
}

function createMockRedisClient(status = 'ready'): MockRedisClient {
  return {
    status,
    on: vi.fn(),
    connect: vi.fn().mockResolvedValue(undefined),
    quit: vi.fn().mockResolvedValue('OK'),
    disconnect: vi.fn(),
    get: vi.fn(),
    getdel: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    incr: vi.fn(),
    eval: vi.fn(),
    ping: vi.fn().mockResolvedValue('PONG'),
  };
}

describe('RedisService', () => {
  it('handles setNxEx return values and rejects non-positive TTLs', async () => {
    const client = createMockRedisClient();
    client.set.mockResolvedValueOnce('OK').mockResolvedValueOnce(null);

    const service = new RedisService(client as unknown as Redis);

    await expect(service.setNxEx('idemp:1', 'locked', 30)).resolves.toBe(true);
    expect(client.set).toHaveBeenCalledWith('idemp:1', 'locked', 'EX', 30, 'NX');

    await expect(service.setNxEx('idemp:1', 'locked', 30)).resolves.toBe(false);
    await expect(service.setNxEx('idemp:1', 'locked', 0)).rejects.toThrow();
    await expect(service.set('k', 'v', -5)).rejects.toThrow();
  });

  it('skips del when no keys are provided and shuts down safely by status', async () => {
    const readyClient = createMockRedisClient('ready');
    const readyService = new RedisService(readyClient as unknown as Redis);

    await expect(readyService.del()).resolves.toBe(0);
    expect(readyClient.del).not.toHaveBeenCalled();

    await readyService.onModuleDestroy();
    expect(readyClient.quit).toHaveBeenCalledTimes(1);

    const reconnectingClient = createMockRedisClient('reconnecting');
    const reconnectingService = new RedisService(reconnectingClient as unknown as Redis);
    await reconnectingService.onModuleDestroy();
    expect(reconnectingClient.disconnect).toHaveBeenCalledTimes(1);
    expect(reconnectingClient.quit).not.toHaveBeenCalled();
  });
});
