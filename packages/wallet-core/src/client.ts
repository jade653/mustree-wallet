import type {
  Account,
  AccountDiscovery,
  AccountsState,
  ActivityList,
  AddNetworkInput,
  BackupAnswer,
  BackupChallenge,
  ConnectedSite,
  Network,
  NetworksState,
  NewWalletDraft,
  PendingRequest,
  Portfolio,
  TokenInfo,
  TokenRef,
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
 * - Every method returns a Promise. Implementations: `WalletService` (src/service, the real
 *   wallet), `MockWalletClient` (src/mock, fake data for building screens), and
 *   `createMessageWalletClient` (src/messages.ts, forwards calls to a WalletService elsewhere,
 *   e.g. the extension's background).
 * - Failures are thrown as `WalletError` (see errors.ts) with a code. The UI turns the
 *   code into localized text; error objects never contain user input.
 * - Secrets (password, recovery phrase) are passed in and never returned, except
 *   `revealRecoveryPhrase`, which requires the password again.
 * - Amounts are decimal strings ("1.25"), never JS numbers: floats lose precision.
 */
export interface WalletClient {
  // --- Status and lock -------------------------------------------------------
  getStatus(): Promise<WalletStatus>;
  /** Throws WRONG_PASSWORD. */
  unlock(password: string): Promise<void>;
  lock(): Promise<void>;
  /**
   * "Log out": deletes the wallet from this device (encrypted phrase, accounts, added tokens and
   * networks, activity). The only way back in is the recovery phrase, so the UI must confirm the
   * user has it written down. Throws WRONG_PASSWORD. Settings (language) are kept.
   */
  resetWallet(password: string): Promise<void>;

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
  /**
   * Adds the next account from the recovery phrase (BIP-44 m/44'/60'/0'/0/n, the same order as
   * MetaMask) and selects it. Throws LOCKED.
   */
  addAccount(): Promise<Account>;
  /**
   * Looks for accounts already used with this recovery phrase and adds them, the way wallets do
   * after importing a phrase. Checks the next addresses in order on the built-in main networks
   * and stops at the first one with no history (no sent transaction, coin or known token).
   * Does not change the selected account. Network failures do not throw: they make
   * `complete` false. Throws LOCKED.
   */
  discoverAccounts(): Promise<AccountDiscovery>;
  getNetworks(): Promise<NetworksState>;
  selectNetwork(chainId: number): Promise<void>;
  /** Throws INVALID_INPUT (e.g. duplicate chain id). */
  addNetwork(input: AddNetworkInput): Promise<Network>;
  removeNetwork(chainId: number): Promise<void>;

  // --- Assets ----------------------------------------------------------------
  /** Throws NETWORK_UNAVAILABLE. */
  getPortfolio(accountId: string, chainId: number): Promise<Portfolio>;
  /**
   * Newest first. Sends made from this wallet, plus tokens received (read from the node's logs,
   * for the tokens in the list). Native coin received is not listed yet: that needs an indexer.
   * If received tokens cannot be read, sends are still returned with `receivedUnavailable: true`.
   */
  getActivity(accountId: string, chainId: number): Promise<ActivityList>;
  /** Reads a token contract without adding it. Throws NOT_A_TOKEN / ALREADY_ADDED / NETWORK_UNAVAILABLE. */
  lookupToken(accountId: string, chainId: number, contract: string): Promise<TokenInfo>;
  /** Adds an ERC-20 token to this network's list (checked on-chain again). Same errors as lookupToken. */
  addToken(chainId: number, contract: string): Promise<TokenRef>;
  /** Tokens the user added on this network, in the order added. */
  getCustomTokens(chainId: number): Promise<TokenRef[]>;
  /** Only user-added tokens can be removed. */
  removeToken(chainId: number, contract: string): Promise<void>;

  // --- Sending ---------------------------------------------------------------
  /** Validates and estimates the fee. Throws INVALID_INPUT / INSUFFICIENT_FUNDS. */
  reviewSend(draft: SendDraft): Promise<TransactionReview>;
  submitSend(draft: SendDraft): Promise<SubmittedTx>;
  getTransactionStatus(txId: string): Promise<TxStatus>;

  // --- Site requests (dApp): not built yet, always empty in WalletService -----
  /** Oldest first. The UI shows them one at a time. */
  getPendingRequests(): Promise<PendingRequest[]>;
  resolveRequest(requestId: string, decision: RequestDecision): Promise<void>;

  // --- Connected sites: not built yet, always empty in WalletService ---------
  getConnectedSites(): Promise<ConnectedSite[]>;
  disconnectSite(origin: string): Promise<void>;

  // --- Settings --------------------------------------------------------------
  getSettings(): Promise<Settings>;
  updateSettings(patch: Partial<Settings>): Promise<Settings>;
  /** Throws WRONG_PASSWORD. */
  revealRecoveryPhrase(password: string): Promise<RecoveryPhraseReveal>;
}
