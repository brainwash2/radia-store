import { describe, expect, it } from 'vitest';
import { isValidAlgerianPhone } from '@/lib/format';

describe('isValidAlgerianPhone', () => {
  it.each([
    '0555123456',
    '0666789012',
    '0777234567',
    '+213555123456',
    '+213 555 12 34 56',
    '0555-12-34-56',
  ])('accepts %s', (phone: string) => {
    expect(isValidAlgerianPhone(phone)).toBe(true);
  });

  it.each([
    '',
    '0255123456',
    '055512345',
    '05551234567',
    '12345',
    '+214555123456',
  ])('rejects %s', (phone: string) => {
    expect(isValidAlgerianPhone(phone)).toBe(false);
  });
});
