/**
 * Web: the browser already has Web Crypto (`crypto.subtle`), so there is nothing to install.
 * Phones use `webCrypto.native.ts` instead.
 *
 * @returns whether native Web Crypto was installed
 */
export function installWebCrypto(): boolean {
  return false;
}
