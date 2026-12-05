import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { ListEventsQueryDto } from '@campus-events/shared';
import { stableStringify } from '../../common/utils/stable-stringify.util.js';
import { REDIS_SERVICE } from '../../core/redis/redis.constants.js';
import type { IRedisService } from '../../core/redis/redis.interface.js';
import type { CachedPublicCatalog } from './events.mapper.js';

export const PUBLIC_EVENTS_VERSION_KEY = 'events:public:ver';
export const PUBLIC_EVENTS_CACHE_TTL_SECONDS = 20;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidCachedCatalog(value: unknown): value is CachedPublicCatalog {
  if (!isRecord(value)) {
    return false;
  }
  if (!Array.isArray(value['items']) || !isRecord(value['meta'])) {
    return false;
  }
  const meta = value['meta'];
  return (
    typeof meta['total'] === 'number' &&
    typeof meta['page'] === 'number' &&
    typeof meta['limit'] === 'number' &&
    typeof meta['totalPages'] === 'number'
  );
}

/**
 * Manages short-TTL Redis caching for anonymous public event catalog queries
 * using O(1) version-key invalidation (`INCR events:public:ver`).
 */
@Injectable()
export class EventsCacheService {
  constructor(@Inject(REDIS_SERVICE) private readonly redisService: IRedisService) {}

  async getPublicCatalogVersion(): Promise<string> {
    const raw = await this.redisService.get(PUBLIC_EVENTS_VERSION_KEY);
    return raw ?? '0';
  }

  async getPublicCatalog(
    version: string,
    query: ListEventsQueryDto,
  ): Promise<CachedPublicCatalog | null> {
    const raw = await this.redisService.get(this.buildCacheKey(version, query));
    if (!raw) {
      return null;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      return isValidCachedCatalog(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  async setPublicCatalog(
    version: string,
    query: ListEventsQueryDto,
    data: CachedPublicCatalog,
  ): Promise<void> {
    await this.redisService.set(
      this.buildCacheKey(version, query),
      JSON.stringify(data),
      PUBLIC_EVENTS_CACHE_TTL_SECONDS,
    );
  }

  async invalidatePublicCatalog(): Promise<void> {
    await this.redisService.incr(PUBLIC_EVENTS_VERSION_KEY);
  }

  private buildCacheKey(version: string, query: ListEventsQueryDto): string {
    const normalizedSearch = query.search?.trim();
    const queryHash = createHash('sha256')
      .update(
        stableStringify({
          search: normalizedSearch && normalizedSearch.length > 0 ? normalizedSearch : undefined,
          category: query.category ?? undefined,
          page: query.page,
          limit: query.limit,
        }),
      )
      .digest('hex');
    return `events:public:v${version}:${queryHash}`;
  }
}
