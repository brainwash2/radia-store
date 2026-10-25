import 'server-only';

type Severity = 'error' | 'warning' | 'info';

export type ErrorContext = {
  path?: string;
  digest?: string;
  userId?: string;
  extra?: Record<string, unknown>;
};

const PII_PATTERNS: readonly RegExp[] = [
  /\b0[5-7][0-9]{8}\b/g,
  /[\w.+-]+@[\w-]+\.[\w.-]+/g,
];

function scrub(message: string): string {
  let out = message;
  for (const pattern of PII_PATTERNS) out = out.replace(pattern, '[redacted]');
  return out;
}

function serializeError(error: unknown): { message: string; stack?: string; name?: string } {
  if (error instanceof Error) {
    return { message: scrub(error.message), stack: error.stack ? scrub(error.stack) : undefined, name: error.name };
  }
  return { message: scrub(String(error)) };
}

async function sendAlert(payload: Record<string, unknown>): Promise<void> {
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3000),
    });
  } catch (err) {
    console.error('[observability] alert webhook failed:', err);
  }
}

function emit(severity: Severity, error: unknown, context: ErrorContext = {}): void {
  const serialized = serializeError(error);
  const record = {
    timestamp: new Date().toISOString(),
    severity,
    service: 'radiastore',
    ...serialized,
    path: context.path,
    digest: context.digest,
    userId: context.userId,
    extra: context.extra,
  };

  (severity === 'error' ? console.error : severity === 'warning' ? console.warn : console.info)(JSON.stringify(record));

  if (severity === 'error') void sendAlert(record);
}

export const logger = {
  error: (error: unknown, context?: ErrorContext) => emit('error', error, context),
  warning: (error: unknown, context?: ErrorContext) => emit('warning', error, context),
  info: (message: string, context?: ErrorContext) => emit('info', message, context),
};
