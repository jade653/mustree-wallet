import type { WalletClient } from './client';
import { WalletError, type WalletErrorCode } from './errors';

/**
 * The message protocol between the UI pages and the background wallet.
 * A request names one WalletClient method and its arguments; the answer is the value
 * or an error code. Only codes cross the boundary, never error messages.
 */
export type WalletMethod = keyof WalletClient;

export interface WalletRequest {
  type: 'wallet-call';
  method: WalletMethod;
  args: unknown[];
}

export type WalletResponse = { ok: true; value: unknown } | { ok: false; code: WalletErrorCode };

/** Every WalletClient method. A Record keyed by the interface makes the compiler catch a missing one. */
const METHODS: Record<WalletMethod, true> = {
  getStatus: true,
  unlock: true,
  lock: true,
  resetWallet: true,
  createWallet: true,
  getBackupChallenge: true,
  verifyBackup: true,
  completeWalletCreation: true,
  importWallet: true,
  getAccounts: true,
  selectAccount: true,
  addAccount: true,
  discoverAccounts: true,
  getNetworks: true,
  selectNetwork: true,
  addNetwork: true,
  removeNetwork: true,
  getPortfolio: true,
  getActivity: true,
  lookupToken: true,
  addToken: true,
  getCustomTokens: true,
  removeToken: true,
  reviewSend: true,
  submitSend: true,
  getTransactionStatus: true,
  getPendingRequests: true,
  resolveRequest: true,
  getConnectedSites: true,
  disconnectSite: true,
  getSettings: true,
  updateSettings: true,
  revealRecoveryPhrase: true,
};

export const WALLET_METHODS = Object.keys(METHODS) as WalletMethod[];

export function isWalletRequest(message: unknown): message is WalletRequest {
  const m = message as Partial<WalletRequest> | null;
  return (
    typeof m === 'object' &&
    m !== null &&
    m.type === 'wallet-call' &&
    typeof m.method === 'string' &&
    Object.hasOwn(METHODS, m.method) &&
    Array.isArray(m.args)
  );
}

/** Background side: runs the request against the real wallet. */
export async function answerWalletRequest(wallet: WalletClient, request: WalletRequest): Promise<WalletResponse> {
  try {
    const method = wallet[request.method] as (...args: unknown[]) => Promise<unknown>;
    return { ok: true, value: (await method.apply(wallet, request.args)) ?? null };
  } catch (error) {
    return { ok: false, code: error instanceof WalletError ? error.code : 'UNKNOWN' };
  }
}

/** UI side: a WalletClient whose every method is a message to the background. */
export function createMessageWalletClient(send: (request: WalletRequest) => Promise<unknown>): WalletClient {
  const call = async (method: WalletMethod, args: unknown[]) => {
    let response: WalletResponse | undefined;
    try {
      response = (await send({ type: 'wallet-call', method, args })) as WalletResponse | undefined;
    } catch {
      throw new WalletError('BACKGROUND_UNAVAILABLE');
    }
    if (!response) throw new WalletError('BACKGROUND_UNAVAILABLE');
    if (!response.ok) throw new WalletError(response.code);
    return response.value;
  };
  return Object.fromEntries(
    WALLET_METHODS.map((method) => [method, (...args: unknown[]) => call(method, args)]),
  ) as unknown as WalletClient;
}
