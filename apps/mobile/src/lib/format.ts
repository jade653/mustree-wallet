import type { Account, Language } from '@mustree/wallet-core';

import type { Translate } from '../i18n';

const LOCALES: Record<Language, string> = { ko: 'ko-KR', en: 'en-US' };

/**
 * Formats a decimal string for display ("1284.5" -> "1,284.5"). Mock amounts are small, so
 * Number is fine here; the real wallet should format base units without floating point.
 */
export function formatAmount(value: string, lang: Language, maxDecimals = 6): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  return new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: maxDecimals }).format(n);
}

/** "0x7a3F…c19E", as in the Figma home and activity rows. */
export function shortAddress(address: string, head = 6, tail = 4): string {
  if (address.length <= head + tail + 1) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

/** "0x7a3F 9e21 B04c …": "0x" plus 4 characters, then groups of 4 (receive and review screens). */
export function groupAddress(address: string): string[] {
  const groups = [address.slice(0, 6)];
  for (let i = 6; i < address.length; i += 4) groups.push(address.slice(i, i + 4));
  return groups;
}

export function accountName(t: Translate, account: Account): string {
  return account.label ?? t('account.default', { n: account.index });
}

export function formatTime(ms: number, lang: Language): string {
  return new Intl.DateTimeFormat(LOCALES[lang], { hour: '2-digit', minute: '2-digit', hour12: false }).format(ms);
}

/** "오늘", "어제", or "12월 2일" for activity section headers. */
export function dayLabel(ms: number, lang: Language, t: Translate, now = Date.now()): string {
  const start = (d: number) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x.getTime();
  };
  const days = Math.round((start(now) - start(ms)) / 86_400_000);
  if (days === 0) return t('activity.today');
  if (days === 1) return t('activity.yesterday');
  return new Intl.DateTimeFormat(LOCALES[lang], { month: 'long', day: 'numeric' }).format(ms);
}

/** Keypad input: digits and one dot, no leading zeros, at most `decimals` fraction digits. */
export function pressKey(current: string, key: string, decimals = 6): string {
  if (key === 'back') return current.slice(0, -1);
  if (key === '.') {
    if (current.includes('.')) return current;
    return current === '' ? '0.' : `${current}.`;
  }
  if (current === '0') return key;
  const dot = current.indexOf('.');
  if (dot >= 0 && current.length - dot > decimals) return current;
  if (current.replace('.', '').length >= 18) return current;
  return current + key;
}

/** Compares two decimal strings without floats. */
export function compareDecimal(a: string, b: string): number {
  const [ai = '0', af = ''] = a.split('.');
  const [bi = '0', bf = ''] = b.split('.');
  const intA = ai.replace(/^0+/, '');
  const intB = bi.replace(/^0+/, '');
  if (intA.length !== intB.length) return intA.length > intB.length ? 1 : -1;
  if (intA !== intB) return intA > intB ? 1 : -1;
  const len = Math.max(af.length, bf.length);
  const fa = af.padEnd(len, '0');
  const fb = bf.padEnd(len, '0');
  return fa === fb ? 0 : fa > fb ? 1 : -1;
}
