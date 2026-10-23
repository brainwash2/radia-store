import 'server-only';

/**
 * Fail-closed access to signing secrets.
 *
 * Before Step 7 the code did `process.env.X || "dev-secret"`: a missing env var
 * in production silently turned into a publicly known HMAC key (forgeable order
 * confirmation tokens, forgeable Chargily webhooks). Now a missing, empty or
 * placeholder secret throws, and callers must refuse the request.
 */

export type SecretName = 'AUTOMATION_WEBHOOK_SECRET' | 'CHARGILY_SECRET_KEY';

export class MissingSecretError extends Error {
  constructor(public readonly secretName: SecretName) {
    super(`missing_secret:${secretName}`);
    this.name = 'MissingSecretError';
  }
}

/** Values that mean "nobody set a real secret" (.env.example placeholders included). */
const PLACEHOLDERS: ReadonlySet<string> = new Set(['', 'dev-secret', 'change-me', 'changeme']);

export function requireSecret(name: SecretName): string {
  const value = process.env[name]?.trim();
  if (!value || PLACEHOLDERS.has(value.toLowerCase())) throw new MissingSecretError(name);
  return value;
}
