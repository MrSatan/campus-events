/**
 * High-level Redis cache, lock, and counter contract used by application services.
 */
export interface IRedisService {
  get(key: string): Promise<string | null>;
  getDel(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<'OK' | null>;
  setNxEx(key: string, value: string, ttlSeconds: number): Promise<boolean>;
  del(...keys: string[]): Promise<number>;
  incr(key: string): Promise<number>;
  evalScript(script: string, keys: string[], args: Array<string | number>): Promise<unknown>;
  ping(): Promise<string>;
}
