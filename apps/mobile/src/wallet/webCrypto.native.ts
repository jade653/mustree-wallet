/**
 * Phones: gives wallet-core the Web Crypto it encrypts the recovery phrase with
 * (`crypto.subtle`: PBKDF2 with 600,000 rounds, then AES-GCM). Hermes has no `crypto.subtle`,
 * and doing those rounds in JavaScript would take many seconds, so react-native-quick-crypto
 * runs them natively (OpenSSL). MetaMask Mobile fills `global.crypto` the same way.
 *
 * Its native part exists only in a development or release build of this app. Expo Go does not
 * have it: then `crypto` is left alone, and the app falls back to the demo wallet.
 *
 * @returns whether native Web Crypto was installed
 */
export function installWebCrypto(): boolean {
  let quick: typeof import('react-native-quick-crypto');
  try {
    quick = require('react-native-quick-crypto') as typeof import('react-native-quick-crypto');
    // Touch the native side once: in Expo Go this is where the missing module shows up.
    quick.getRandomValues(new Uint8Array(1));
  } catch {
    return false;
  }
  const g = globalThis as { crypto?: object };
  g.crypto = {
    ...g.crypto,
    getRandomValues: quick.getRandomValues,
    randomUUID: quick.randomUUID,
    subtle: quick.subtle,
  };
  return true;
}
