import type {
  AccountsState,
  ActivityItem,
  AddNetworkInput,
  BackupAnswer,
  BackupChallenge,
  ConnectedSite,
  Network,
  NetworksState,
  NewWalletDraft,
  PendingRequest,
  Portfolio,
  RecoveryPhraseReveal,
  RequestDecision,
  SendDraft,
  Settings,
  SubmittedTx,
  TransactionReview,
  TxStatus,
  WalletStatus,
} from './types';

/**
 * The only door from the UI to the wallet.
 *
 * - Every method returns a Promise: the real implementation talks to the background
 *   service worker by messages.
 * - Failures are thrown as `WalletError` (see errors.ts) with a code. The UI turns the
 *   code into localized text; error objects never contain user input.
 * - Secrets (password, recovery phrase) are passed in and never returned, except
 *   `revealRecoveryPhrase`, which requires the password again.
 *
 * Today: `MockWalletClient` (src/wallet/mock). Next step: a `BackgroundWalletClient`
 * that forwards each call to the background through src/platform.
 */
export interface WalletClient {
  // --- Status and lock -------------------------------------------------------
  getStatus(): Promise<WalletStatus>;
  /** Throws WRONG_PASSWORD. */
  unlock(password: string): Promise<void>;
  lock(): Promise<void>;

  // --- Onboarding ------------------------------------------------------------
  /** Starts creating a wallet. The phrase stays inside the wallet until confirmed. */
  createWallet(params: { password: string }): Promise<NewWalletDraft>;
  getBackupChallenge(draftId: string): Promise<BackupChallenge>;
  /** Resolves false when any answer is wrong. */
  verifyBackup(draftId: string, answers: BackupAnswer[]): Promise<boolean>;
  completeWalletCreation(draftId: string): Promise<void>;
  /** Throws INVALID_INPUT when the phrase is not acceptable. */
  importWallet(params: { words: string[]; password: string }): Promise<void>;

  // --- Accounts and networks -------------------------------------------------
  getAccounts(): Promise<AccountsState>;
  selectAccount(accountId: string): Promise<void>;
  getNetworks(): Promise<NetworksState>;
  selectNetwork(chainId: number): Promise<void>;
  /** Throws INVALID_INPUT (e.g. duplicate chain id). */
  addNetwork(input: AddNetworkInput): Promise<Network>;
  removeNetwork(chainId: number): Promise<void>;

  // --- Assets ----------------------------------------------------------------
  /** Throws NETWORK_UNAVAILABLE. */
  getPortfolio(accountId: string, chainId: number): Promise<Portfolio>;
  getActivity(accountId: string, chainId: number): Promise<ActivityItem[]>;

  // --- Sending ---------------------------------------------------------------
  /** Validates and estimates the fee. Throws INVALID_INPUT / INSUFFICIENT_FUNDS. */
  reviewSend(draft: SendDraft): Promise<TransactionReview>;
  submitSend(draft: SendDraft): Promise<SubmittedTx>;
  getTransactionStatus(txId: string): Promise<TxStatus>;

  // --- Site requests (dApp) --------------------------------------------------
  /** Oldest first. The UI shows them one at a time. */
  getPendingRequests(): Promise<PendingRequest[]>;
  resolveRequest(requestId: string, decision: RequestDecision): Promise<void>;

  // --- Connected sites -------------------------------------------------------
  getConnectedSites(): Promise<ConnectedSite[]>;
  disconnectSite(origin: string): Promise<void>;

  // --- Settings --------------------------------------------------------------
  getSettings(): Promise<Settings>;
  updateSettings(patch: Partial<Settings>): Promise<Settings>;
  /** Throws WRONG_PASSWORD. */
  revealRecoveryPhrase(password: string): Promise<RecoveryPhraseReveal>;
}
