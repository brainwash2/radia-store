import 'server-only';

export function getClientIp(h: Headers): string {
  const real = h.get('x-real-ip')?.trim();
  if (real) return real.slice(0, 64);
  const last = h.get('x-forwarded-for')?.split(',').pop()?.trim();
  return last ? last.slice(0, 64) : 'unknown';
}
