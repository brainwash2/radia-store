import 'server-only';
import { headers } from 'next/headers';

export async function getNonce(): Promise<string | undefined> {
  const h = await headers();
  return h.get('x-nonce') ?? undefined;
}
