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

/** What a scanned QR code says about where to send. */
export interface ScannedRecipient {
  /** Shape-checked only (0x + 40 hex). The wallet still checks the checksum when sending. */
  address: string;
  /** The chain the code asks for (EIP-681 "@chainId"), if it names one. */
  chainId?: number;
  /** For an ERC-20 transfer code (EIP-681 ".../transfer?address=…"): the token contract. */
  tokenAddress?: string;
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/**
 * Reads the recipient from a scanned QR code: a bare address (what our receive screen shows,
 * and most wallets) or an EIP-681 link ("ethereum:0x…@1", "ethereum:0xToken@1/transfer?address=0x…").
 * Returns null for anything else, so a code that is not an address is never typed into the field.
 */
export function parseRecipientQr(text: string): ScannedRecipient | null {
  const raw = text.trim();
  if (ADDRESS.test(raw)) return { address: raw };

  const uri = /^ethereum:(?:pay-)?(0x[0-9a-fA-F]{40})(?:@(\d+))?(?:\/([A-Za-z0-9_]+))?(?:\?(.*))?$/i.exec(raw);
  if (!uri) return null;
  const [, target = '', chain, fn, query] = uri; // target always matches; the default only satisfies the type
  const chainId = chain === undefined ? undefined : Number(chain);
  if (chainId !== undefined && !(Number.isSafeInteger(chainId) && chainId > 0)) return null;
  const withChain = (r: ScannedRecipient): ScannedRecipient => (chainId === undefined ? r : { ...r, chainId });

  if (fn === undefined) return withChain({ address: target });
  if (fn !== 'transfer') return null;
  // ERC-20 transfer: the link's target is the token, the recipient is the "address" parameter.
  const to = new URLSearchParams(query ?? '').get('address');
  if (!to || !ADDRESS.test(to)) return null;
  return withChain({ address: to, tokenAddress: target });
}
