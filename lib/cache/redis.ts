import 'server-only';
import Redis from 'ioredis';

let client: Redis | null = null;
export function getRedis(): Redis {
  if (!client) client = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');
  return client;
}

export async function getOrSetCache<T>(key: string, ttlSeconds: number, compute: () => Promise<T>): Promise<T> {
  const redis = getRedis();
  try {
    const cached = await redis.get(key);
    if (cached) return JSON.parse(cached) as T;
  } catch (err) {
    console.error('[cache] read failed, falling through to DB:', err);
  }
  const fresh = await compute();
  try {
    await redis.set(key, JSON.stringify(fresh), 'EX', ttlSeconds);
  } catch (err) {
    console.error('[cache] write failed (non-fatal):', err);
  }
  return fresh;
}

export async function invalidateCache(key: string): Promise<void> {
  try {
    await getRedis().del(key);
  } catch (err) {
    console.error('[cache] invalidate failed (non-fatal):', err);
  }
}

export const CACHE_KEYS = {
  dashboardMetrics: 'admin:dashboard-metrics',
} as const;
