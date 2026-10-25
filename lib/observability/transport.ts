import 'server-only';

export type TransportEvent = {
  name: string;
  message: string;
  stack?: string;
  digest?: string;
  severity: 'error' | 'critical';
  ctx?: unknown;
};

const DEDUPE_MS = 5 * 60_000;
const recent = new Map<string, number>();

export function isTransportConfigured(): boolean {
  return Boolean(process.env.SENTRY_DSN?.trim() || process.env.ALERT_WEBHOOK_URL?.trim());
}

function parseDsn(dsn: string): { key: string; origin: string; projectId: string } | null {
  try {
    const u = new URL(dsn);
    const projectId = u.pathname.replace(/^\//, '');
    if (!u.username || !projectId) return null;
    return { key: u.username, origin: `${u.protocol}//${u.host}`, projectId };
  } catch {
    return null;
  }
}

async function sendSentry(ev: TransportEvent): Promise<void> {
  const dsn = process.env.SENTRY_DSN?.trim();
  const parsed = dsn ? parseDsn(dsn) : null;
  if (!parsed) return;

  const eventId = crypto.randomUUID().replace(/-/g, '');
  const event = {
    event_id: eventId, timestamp: Date.now() / 1000, platform: 'node', level: ev.severity === 'critical' ? 'fatal' : 'error', environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'unknown', release: process.env.VERCEL_GIT_COMMIT_SHA, server_name: 'radiastore', exception: { values: [{ type: ev.name, value: ev.message }] }, extra: { stack: ev.stack, digest: ev.digest, ctx: ev.ctx },
  };
  const body = [JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() }), JSON.stringify({ type: 'event' }), JSON.stringify(event)].join('\n');

  await fetch(`${parsed.origin}/api/${parsed.projectId}/envelope/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-sentry-envelope', 'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=radiastore-lite/1.0, sentry_key=${parsed.key}` },
    body,
    signal: AbortSignal.timeout(3000),
  });
}

async function sendWebhook(ev: TransportEvent): Promise<void> {
  const url = process.env.ALERT_WEBHOOK_URL?.trim();
  if (!url || ev.severity !== 'critical') return;
  const text = `🚨 [RadiaStore ${process.env.VERCEL_ENV ?? process.env.NODE_ENV}] ${ev.name}: ${ev.message}`.slice(0, 1500);
  await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, content: text }), signal: AbortSignal.timeout(3000) });
}

export async function forwardEvent(ev: TransportEvent): Promise<void> {
  const fingerprint = `${ev.name}:${ev.message.slice(0, 120)}`;
  const now = Date.now();
  const last = recent.get(fingerprint);
  if (last !== undefined && now - last < DEDUPE_MS) return;
  recent.set(fingerprint, now);
  if (recent.size > 200) {
    const oldest = recent.keys().next().value;
    if (oldest !== undefined) recent.delete(oldest);
  }
  await Promise.allSettled([sendSentry(ev), sendWebhook(ev)]);
}
