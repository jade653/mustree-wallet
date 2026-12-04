/**
 * Quick shape checks for form fields, so a UI can show an error before asking the wallet.
 * The wallet checks again (EIP-55 checksum, zero address, decimals, balance) and has the last word.
 */

/** 0x + 40 hex characters. */
export function isAddressShape(text: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(text.trim());
}

/** A positive decimal like "1", "0.5" or "12.345". No signs, exponents or separators. */
export function isAmountShape(text: string): boolean {
  const t = text.trim();
  return /^\d+(\.\d+)?$/.test(t) && /[1-9]/.test(t);
}
