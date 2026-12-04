export type WalletErrorCode =
  | 'WRONG_PASSWORD'
  | 'LOCKED'
  | 'NOT_FOUND'
  | 'INVALID_INPUT'
  | 'INSUFFICIENT_FUNDS'
  | 'NETWORK_UNAVAILABLE'
  /** The address has no ERC-20 token contract on this network. */
  | 'NOT_A_TOKEN'
  /** The item is already in the list. */
  | 'ALREADY_ADDED'
  /** The background did not answer, e.g. it still runs older code after an update. */
  | 'BACKGROUND_UNAVAILABLE'
  | 'UNKNOWN';

/**
 * Errors crossing the WalletClient boundary.
 * The message is for developers only and must never include user input
 * (passwords, phrases, addresses typed by the user).
 */
export class WalletError extends Error {
  readonly code: WalletErrorCode;

  constructor(code: WalletErrorCode, devMessage?: string) {
    super(devMessage ?? code);
    this.name = 'WalletError';
    this.code = code;
  }
}

export function errorCodeOf(error: unknown): WalletErrorCode {
  return error instanceof WalletError ? error.code : 'UNKNOWN';
}
