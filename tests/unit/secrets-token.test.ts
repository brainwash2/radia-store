import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHmac } from 'node:crypto';

vi.mock('server-only', () => ({}));

import { MissingSecretError, requireSecret } from '@/lib/auth/secrets';
import {
  CONFIRMATION_TOKEN_TTL_MS,
  signConfirmationToken,
  verifyConfirmationToken,
} from '@/lib/orders/confirmation-token';

const SECRET = 'a-real-looking-secret-0123456789abcdef';

beforeEach(() => {
  vi.stubEnv('AUTOMATION_WEBHOOK_SECRET', SECRET);
  vi.stubEnv('CHARGILY_SECRET_KEY', SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('requireSecret (fail closed)', () => {
  it('returns a real secret', () => {
    expect(requireSecret('CHARGILY_SECRET_KEY')).toBe(SECRET);
  });

  it('throws for a missing, empty or whitespace-only value', () => {
    vi.stubEnv('CHARGILY_SECRET_KEY', '');
    expect(() => requireSecret('CHARGILY_SECRET_KEY')).toThrow(MissingSecretError);
    vi.stubEnv('CHARGILY_SECRET_KEY', '   ');
    expect(() => requireSecret('CHARGILY_SECRET_KEY')).toThrow(MissingSecretError);
    vi.unstubAllEnvs();
    delete process.env.CHARGILY_SECRET_KEY;
    expect(() => requireSecret('CHARGILY_SECRET_KEY')).toThrow(MissingSecretError);
  });

  it('throws for the well-known placeholders, in any case', () => {
    for (const placeholder of ['dev-secret', 'change-me', 'changeme', 'CHANGE-ME', ' Dev-Secret ']) {
      vi.stubEnv('AUTOMATION_WEBHOOK_SECRET', placeholder);
      expect(() => requireSecret('AUTOMATION_WEBHOOK_SECRET'), placeholder).toThrow(MissingSecretError);
    }
  });

  it('carries the secret name, never its value', () => {
    vi.stubEnv('AUTOMATION_WEBHOOK_SECRET', 'change-me');
    try {
      requireSecret('AUTOMATION_WEBHOOK_SECRET');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(MissingSecretError);
      expect((err as MissingSecretError).secretName).toBe('AUTOMATION_WEBHOOK_SECRET');
      expect((err as Error).message).not.toContain('change-me');
    }
  });
});

describe('confirmation token', () => {
  const NOW = 1_800_000_000_000;

  it('round-trips', () => {
    const token = signConfirmationToken('RS-1', '0555123456', NOW);
    expect(verifyConfirmationToken(token, NOW + 1000)).toEqual({ publicId: 'RS-1', phone: '0555123456' });
  });

  it('expires after the TTL', () => {
    const token = signConfirmationToken('RS-1', '0555123456', NOW);
    expect(verifyConfirmationToken(token, NOW + CONFIRMATION_TOKEN_TTL_MS - 1)).not.toBeNull();
    expect(verifyConfirmationToken(token, NOW + CONFIRMATION_TOKEN_TTL_MS + 1)).toBeNull();
  });

  it('rejects a token whose claims were tampered with', () => {
    const token = signConfirmationToken('RS-1', '0555123456', NOW);
    const claims = JSON.parse(Buffer.from(token, 'base64url').toString('utf8')) as Record<string, unknown>;
    for (const patch of [{ publicId: 'RS-2' }, { phone: '0666000000' }, { exp: Number(claims.exp) + 1_000_000 }]) {
      const forged = Buffer.from(JSON.stringify({ ...claims, ...patch })).toString('base64url');
      expect(verifyConfirmationToken(forged, NOW + 1000)).toBeNull();
    }
  });

  it('rejects a token signed with another secret', () => {
    const exp = NOW + 10_000;
    const sig = createHmac('sha256', 'some-other-secret').update(`RS-1.0555123456.${exp}`).digest('hex');
    const forged = Buffer.from(JSON.stringify({ publicId: 'RS-1', phone: '0555123456', exp, sig })).toString('base64url');
    expect(verifyConfirmationToken(forged, NOW)).toBeNull();
  });

  it('rejects malformed input without throwing', () => {
    const wrongTypes = Buffer.from(JSON.stringify({ publicId: 1, phone: 2, exp: '3', sig: 4 })).toString('base64url');
    const shortSig = Buffer.from(JSON.stringify({ publicId: 'RS-1', phone: '0', exp: NOW + 5, sig: 'ab' })).toString('base64url');
    for (const bad of ['', 'not-a-token', '%%%', Buffer.from('null').toString('base64url'), Buffer.from('[]').toString('base64url'), wrongTypes, shortSig]) {
      expect(verifyConfirmationToken(bad, NOW), bad).toBeNull();
    }
  });

  it('refuses to sign or verify without a real secret', () => {
    const token = signConfirmationToken('RS-1', '0555123456', NOW);
    vi.stubEnv('AUTOMATION_WEBHOOK_SECRET', 'change-me');
    expect(() => signConfirmationToken('RS-1', '0555123456', NOW)).toThrow(MissingSecretError);
    expect(() => verifyConfirmationToken(token, NOW)).toThrow(MissingSecretError);
  });
});
