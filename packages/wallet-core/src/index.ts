/**
 * The contract between a wallet UI and the wallet. Safe to import from UI code:
 * no keys, no network, no crypto. A UI only ever talks to a `WalletClient`.
 *
 * Other entry points:
 * - `@mustree/wallet-core/mock`    fake wallet for building screens without a chain
 * - `@mustree/wallet-core/service` the real wallet (keys, signing); never import it into UI code
 * - `@mustree/wallet-core/chain`   low-level chain access used by the service and the CLI
 */
export type { WalletClient } from './client';
export { errorCodeOf, WalletError, type WalletErrorCode } from './errors';
export {
  answerWalletRequest,
  createMessageWalletClient,
  isWalletRequest,
  WALLET_METHODS,
  type WalletRequest,
  type WalletResponse,
} from './messages';
export type { Store } from './store';
export { isAddressShape, isAmountShape, parseRecipientQr, type ScannedRecipient } from './validate';
export * from './types';
