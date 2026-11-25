import type { Language } from '@/wallet/types';

const LOCALES: Record<Language, string> = { ko: 'ko-KR', en: 'en-US' };

/**
 * Formats a decimal string for display. Mock amounts are small, so Number is fine here.
 * The real wallet must format bigint base units without going through floating point.
 */
export function formatAmount(value: string, lang: Language, maxDecimals = 6): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  return new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: maxDecimals }).format(n);
}

export function formatFiat(value: string | null, lang: Language): string | null {
  if (value === null) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return new Intl.NumberFormat(LOCALES[lang], { style: 'currency', currency: 'USD' }).format(n);
}

export function formatDateTime(ms: number, lang: Language): string {
  return new Intl.DateTimeFormat(LOCALES[lang], { dateStyle: 'medium', timeStyle: 'short' }).format(ms);
}

export function formatDate(ms: number, lang: Language): string {
  return new Intl.DateTimeFormat(LOCALES[lang], { dateStyle: 'long' }).format(ms);
}

export function formatRelative(ms: number, lang: Language, now = Date.now()): string {
  const rtf = new Intl.RelativeTimeFormat(LOCALES[lang], { numeric: 'auto' });
  const diffMin = Math.round((ms - now) / 60_000);
  if (Math.abs(diffMin) < 60) return rtf.format(diffMin, 'minute');
  const diffHour = Math.round(diffMin / 60);
  if (Math.abs(diffHour) < 24) return rtf.format(diffHour, 'hour');
  return rtf.format(Math.round(diffHour / 24), 'day');
}

/** 0x1234…abcd */
export function shortAddress(address: string, head = 6, tail = 4): string {
  if (address.length <= head + tail + 1) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

/** Splits an address into 4-character groups so the whole thing is easy to compare. */
export function groupAddress(address: string): string[] {
  const body = address.startsWith('0x') ? address.slice(2) : address;
  const groups: string[] = [];
  for (let i = 0; i < body.length; i += 4) groups.push(body.slice(i, i + 4));
  return ['0x', ...groups];
}

export function hostOf(origin: string): string {
  try {
    return new URL(origin).host;
  } catch {
    return origin;
  }
}

export function isHttps(origin: string): boolean {
  return origin.startsWith('https://');
}

export const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;
