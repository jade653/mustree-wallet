/**
 * Small gaps between React Native and what @mustree/wallet-core expects from a browser-like
 * runtime. Imported first, before the wallet is created.
 */
import * as ExpoCrypto from 'expo-crypto';
import { getLocales } from 'expo-localization';

import { installWebCrypto } from './webCrypto';

// Phones: native Web Crypto (crypto.subtle, getRandomValues, randomUUID) for the real wallet.
// Does nothing on web, where the browser has it, or in Expo Go, which lacks the native module.
installWebCrypto();

// wallet-core reads navigator.language for the default language. React Native has a
// `navigator` object without `language`, which would throw.
const nav = globalThis.navigator as (Navigator & { language?: string }) | undefined;
if (nav && typeof nav.language !== 'string') {
  try {
    Object.defineProperty(nav, 'language', { value: getLocales()[0]?.languageTag ?? 'en', configurable: true });
  } catch {
    // Read-only navigator: defaultSettings() falls back to English.
  }
}

// Both wallets use crypto.getRandomValues; the real one also crypto.randomUUID for drafts.
// Where nothing above provided them (Expo Go), expo-crypto fills them in (native secure random).
const g = globalThis as { crypto?: { getRandomValues?: unknown; randomUUID?: unknown } };
g.crypto ??= {};
if (typeof g.crypto.getRandomValues !== 'function') g.crypto.getRandomValues = ExpoCrypto.getRandomValues;
if (typeof g.crypto.randomUUID !== 'function') g.crypto.randomUUID = ExpoCrypto.randomUUID;
