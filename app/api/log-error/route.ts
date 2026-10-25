import { NextResponse } from 'next/server';
import { logger } from '@/lib/observability/logger';
import { checkAndConsumeRateLimit } from '@/lib/auth/rate-limit';

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (typeof body !== 'object' || body === null) return NextResponse.json({ ok: false }, { status: 400 });

  const { message, digest, path } = body as Record<string, unknown>;
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const limit = await checkAndConsumeRateLimit('client_error', `client_error:${ip}`);
  if (!limit.ok) return NextResponse.json({ ok: false }, { status: 429 });

  logger.error(typeof message === 'string' ? new Error(message.slice(0, 2000)) : 'unknown client error', {
    digest: typeof digest === 'string' ? digest.slice(0, 200) : undefined,
    path: typeof path === 'string' ? path.slice(0, 300) : undefined,
  });

  return NextResponse.json({ ok: true });
}
