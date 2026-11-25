export type WalletErrorCode =
  | 'WRONG_PASSWORD'
  | 'LOCKED'
  | 'NOT_FOUND'
  | 'INVALID_INPUT'
  | 'INSUFFICIENT_FUNDS'
  | 'NETWORK_UNAVAILABLE'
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
