import 'server-only';
import Redis from 'ioredis';
import { logger } from '@/lib/observability/logger';

const PREFIX = 'rs:v1:';
const BREAKER_MS = 30_000;
let client: Redis | null = null;
let breakerUntil = 0;
const inflight = new Map<string, Promise<unknown>>();

// Fix: Export both keys to satisfy imports in admin pages
export const CACHE_KEYS = {
  adminDashboard: 'admin:dashboard:metrics',
  dashboardMetrics: 'admin:dashboard:metrics'
} as const;

function trip(reason: string): void { breakerUntil = Date.now() + BREAKER_MS; logger.warn(reason, { area: 'cache' }); }

export function getRedis(): Redis | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url || Date.now() < breakerUntil) return null;
  if (client && client.status === 'end') client = null;
  if (!client) {
    client = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false, connectTimeout: 1_000, commandTimeout: 500, retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1_000)) });
    client.on('error', (err: Error) => trip(err.message));
  }
  return client;
}
async function ready(): Promise<Redis | null> {
  const c = getRedis();
  if (!c) return null;
  if (c.status === 'wait') {
    try { await c.connect(); } catch (err) { trip(err instanceof Error ? err.message : 'connect failed'); return null; }
  }
  return c.status === 'ready' ? c : null;
}
export async function getOrSetCache<T>(key: string, ttlSeconds: number, compute: () => Promise<T>): Promise<T> {
  const fullKey = PREFIX + key;
  const redis = await ready();
  if (redis) {
    try { const hit = await redis.get(fullKey); if (hit !== null) { try { const parsed = JSON.parse(hit) as T; if (parsed !== null && parsed !== undefined) return parsed; } catch { /* fall through */ } } } catch (err) { trip(err instanceof Error ? err.message : 'get failed'); }
  }
  const existing = inflight.get(fullKey) as Promise<T> | undefined;
  if (existing) return existing;
  const pending = (async () => {
    const fresh = await compute();
    if (fresh !== null && fresh !== undefined) {
      const writer = await ready();
      if (writer) { try { await writer.set(fullKey, JSON.stringify(fresh), 'EX', ttlSeconds); } catch (err) { trip(err instanceof Error ? err.message : 'set failed'); } }
    }
    return fresh;
  })().finally(() => inflight.delete(fullKey));
  inflight.set(fullKey, pending);
  return pending;
}
export async function invalidateCache(...keys: string[]): Promise<void> {
  try { const redis = await ready(); if (redis && keys.length > 0) await redis.del(...keys.map((k) => PREFIX + k)); } catch (err) { trip(err instanceof Error ? err.message : 'del failed'); }
}
