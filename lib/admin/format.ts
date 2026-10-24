/** Formatting helpers for the admin screens. Pure, French, Africa/Algiers. */

const ALGIERS_TZ = 'Africa/Algiers';

const DATE_TIME = new Intl.DateTimeFormat('fr-FR', {
  timeZone: ALGIERS_TZ,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const DATE_ONLY = new Intl.DateTimeFormat('fr-FR', {
  timeZone: ALGIERS_TZ,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  // Use a hardcoded replacement to guarantee server/client match
  return DATE_TIME.format(d).replace(/\u202f/g, ' ');
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return DATE_ONLY.format(d).replace(/\u202f/g, ' ');
}

/** 0555123456 -> "0555 12 34 56". Anything that is not a plain 10-digit number is returned as is. */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/[\s.-]/g, '');
  if (!/^0\d{9}$/.test(digits)) return phone;
  return `${digits.slice(0, 4)} ${digits.slice(4, 6)} ${digits.slice(6, 8)} ${digits.slice(8, 10)}`;
}

/** Digits-only international form for tel: / WhatsApp links ("0555123456" -> "213555123456"). */
export function toInternationalPhone(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  if (digits.startsWith('213')) return digits;
  if (digits.startsWith('0')) return `213${digits.slice(1)}`;
  return `213${digits}`;
}
