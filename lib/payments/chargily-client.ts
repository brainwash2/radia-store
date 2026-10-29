import 'server-only';
import { ChargilyClient } from '@chargily/chargily-pay';
import { requireSecret } from '@/lib/auth/secrets';
import { getChargilyMode } from '@/lib/payments/chargily-mode';

export class ChargilyConfigError extends Error {
  constructor(mode: string) {
    super(`chargily_key_mode_mismatch:${mode}`);
    this.name = 'ChargilyConfigError';
  }
}

export function createChargilyClient(): ChargilyClient {
  const mode = getChargilyMode();
  const apiKey = requireSecret('CHARGILY_SECRET_KEY');
  if (!apiKey.startsWith(`${mode}_`)) throw new ChargilyConfigError(mode);
  return new ChargilyClient({ api_key: apiKey, mode });
}
