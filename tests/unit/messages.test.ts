import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

function load(rel: string): Record<string, unknown> {
  const buf = readFileSync(join(process.cwd(), rel));
  expect(buf.includes(0), `${rel} contains NUL bytes`).toBe(false);
  expect(buf[0] === 0xef && buf[1] === 0xbb, `${rel} has a BOM`).toBe(false);
  const text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
  return JSON.parse(text) as Record<string, unknown>;
}
function keys(obj: unknown, prefix = ''): string[] {
  if (typeof obj !== 'object' || obj === null) return [prefix];
  return Object.entries(obj).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

describe('i18n message files', () => {
  it('fr.json and ar.json are valid UTF-8 JSON without NUL bytes', () => { expect(() => load('messages/fr.json')).not.toThrow(); expect(() => load('messages/ar.json')).not.toThrow(); });
  it('every French key exists in Arabic', () => { const ar = new Set(keys(load('messages/ar.json'))); const missing = keys(load('messages/fr.json')).filter((k) => !ar.has(k)); expect(missing).toEqual([]); });
});
