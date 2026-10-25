import 'server-only';
import { after } from 'next/server';
import { forwardEvent, isTransportConfigured, type TransportEvent } from '@/lib/observability/transport';

type Level = 'debug' | 'info' | 'warn' | 'error';

export type ErrorContext = {
  path?: string;
  digest?: string;
  userId?: string;
  area?: string;
  severity?: 'error' | 'critical';
  error?: unknown;
  extra?: Record<string, unknown>;
};

const SENSITIVE_KEY = /pass(word)?|secret|token|authorization|cookie|api[-_]?key|signature|phone|email|address|otp|code_hash|proof|card/i;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE_RE = /(?:\+?213|\b0)[5-7]\d{8}\b/g;

export function scrub(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[truncated]';
  if (typeof value === 'string') return value.length > 500 ? `${value.slice(0, 500)}…` : value;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => scrub(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE_KEY.test(k) ? '[redacted]' : scrub(v, depth + 1);
  }
  return out;
}

function redactText(s: string): string {
  return s.replace(EMAIL_RE, '[email]').replace(PHONE_RE, '[phone]').slice(0, 500);
}

export type NormalizedError = { name: string; message: string; stack?: string; digest?: string };

export function normalizeError(err: unknown): NormalizedError {
  if (err instanceof Error) {
    return { name: err.name, message: redactText(err.message), stack: err.stack ? redactText(err.stack.split('\n').slice(0, 25).join('\n')).slice(0, 4000) : undefined, digest: (err as { digest?: string }).digest };
  }
  if (typeof err === 'string') return { name: 'NonError', message: redactText(err) };
  try { return { name: 'NonError', message: redactText(JSON.stringify(err) ?? String(err)) }; } catch { return { name: 'NonError', message: 'unserializable error value' }; }
}

function normalizeInput(msg: unknown): string {
  if (msg instanceof Error) return msg.message;
  if (typeof msg === 'string') return msg;
  try { return JSON.stringify(msg); } catch { return String(msg); }
}

function emit(level: Level, msg: unknown, ctx?: ErrorContext): void {
  if (level === 'debug' && process.env.NODE_ENV === 'production') return;
  const normalizedMsg = redactText(normalizeInput(msg));
  const line = JSON.stringify({ ts: new Date().toISOString(), level, msg: normalizedMsg, env: process.env.VERCEL_ENV ?? process.env.NODE_ENV, release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7), ...(ctx ? { ctx: scrub(ctx) } : {}) });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (msg: unknown, ctx?: ErrorContext) => emit('debug', msg, ctx),
  info: (msg: unknown, ctx?: ErrorContext) => emit('info', msg, ctx),
  warn: (msg: unknown, ctx?: ErrorContext) => emit('warn', msg, ctx),
  error: (msg: unknown, ctx?: ErrorContext) => emit('error', msg, ctx),
};

export function runAfterResponse(task: () => Promise<void>): void {
  const safe = () => task().catch(() => undefined);
  try { after(safe); } catch { void safe(); }
}

export function captureException(err: unknown, context: ErrorContext = {}): void {
  const { severity = 'error', ...rest } = context;
  const normalized = normalizeError(err);
  emit('error', normalized.message, { severity, error: normalized, ...rest });
  if (!isTransportConfigured()) return;
  const event: TransportEvent = { ...normalized, severity, ctx: scrub(rest) };
  runAfterResponse(() => forwardEvent(event));
}
