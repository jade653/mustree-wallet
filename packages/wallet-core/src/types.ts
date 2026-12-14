/**
 * Data shapes shared by the UI and any WalletClient implementation.
 *
 * Rule of thumb: the UI never interprets raw transactions itself. Whoever implements
 * WalletClient (WalletService, or MockWalletClient for screens) decodes a
 * request and hands the UI an already-interpreted `TransactionReview`. The UI only
 * renders it. All human-readable text is produced by the UI from codes, so the
 * language can change without asking the wallet again.
 */

export type Hex = `0x${string}`;
/** 0x-prefixed, 40 hex characters. The wallet also checks the EIP-55 checksum when mixed-case. */
export type Address = string;
export type Language = 'ko' | 'en';

// ---------------------------------------------------------------------------
// Status, accounts, networks
// ---------------------------------------------------------------------------

export interface WalletStatus {
  /** A wallet (vault) exists. False means onboarding is needed. */
  hasWallet: boolean;
  locked: boolean;
}

export interface Account {
  id: string;
  /** 1-based position, used for the default name ("Account 1"). */
  index: number;
  /** User-chosen name. null = show the localized default name. */
  label: string | null;
  address: Address;
}

export interface AccountsState {
  accounts: Account[];
  /** Always one of `accounts`. */
  selected: Account;
}

/** What `discoverAccounts` found. */
export interface AccountDiscovery {
  /** Accounts added to the list, in order. Empty when nothing new was found. */
  added: Account[];
  /**
   * false when the search may have missed accounts: a network could not be reached, or the
   * per-search limit was hit. The UI can point to "add account" for the rest.
   */
  complete: boolean;
}

export interface Network {
  chainId: number;
  name: string;
  nativeSymbol: string;
  rpcUrl: string;
  explorerUrl: string | null;
  isTestnet: boolean;
  /** Added by the user (or a site). Built-in networks cannot be removed. */
  isCustom: boolean;
}

export interface NetworksState {
  networks: Network[];
  /** Always one of `networks`. */
  selected: Network;
}

export interface AddNetworkInput {
  chainId: number;
  name: string;
  nativeSymbol: string;
  rpcUrl: string;
  explorerUrl: string | null;
}

// ---------------------------------------------------------------------------
// Assets and activity
// ---------------------------------------------------------------------------

export interface TokenBalance {
  id: string;
  symbol: string;
  name: string;
  /** Decimal string in token units, e.g. "1.2345". */
  balance: string;
  /** Decimal string in USD, null when no price is known. */
  fiatValue: string | null;
  isNative: boolean;
  contract: Address | null;
  /** Added by the user; can be removed. */
  isCustom: boolean;
}

/** What a token contract says about itself. Symbol and name are not proof of anything. */
export interface TokenInfo {
  contract: Address;
  symbol: string;
  name: string;
  decimals: number;
  /** The given account's balance, decimal string. */
  balance: string;
}

export interface Portfolio {
  /** Decimal string in USD. */
  totalFiat: string;
  nativeSymbol: string;
  nativeBalance: string;
  tokens: TokenBalance[];
}

export type ActivityKind = 'send' | 'receive' | 'approve' | 'contractCall';
export type ActivityStatus = 'pending' | 'confirmed' | 'failed';

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  status: ActivityStatus;
  /** Unix ms */
  timestamp: number;
  amount: string | null;
  symbol: string | null;
  counterparty: Address;
  /** On-chain transaction hash, for copying or an explorer link. null in demo data. */
  hash: Hex | null;
}

export interface ActivityList {
  /** Newest first. */
  items: ActivityItem[];
  /**
   * Some of what was received could not be read: tokens (node offline, or it refused the log
   * query) or native coin (indexer unreachable). Sends and whatever did load are still listed.
   * Show a notice so "nothing received" is not confused with "could not load".
   */
  receivedUnavailable: boolean;
}

// ---------------------------------------------------------------------------
// Settings and connected sites
// ---------------------------------------------------------------------------

export const AUTO_LOCK_OPTIONS = [1, 5, 15, 30, 60] as const;
export type AutoLockMinutes = (typeof AUTO_LOCK_OPTIONS)[number];

export interface Settings {
  language: Language;
  autoLockMinutes: AutoLockMinutes;
}

export interface ConnectedSite {
  origin: string;
  accountIds: string[];
  /** Unix ms */
  connectedAt: number;
}

// ---------------------------------------------------------------------------
// Onboarding
// ---------------------------------------------------------------------------

/**
 * A wallet being created but not yet confirmed. The phrase is generated and held by the
 * wallet; the UI only receives the words to display.
 */
export interface NewWalletDraft {
  draftId: string;
  words: string[];
  /** True only in the mock: fixed fake words that must be labeled as demo data. */
  isDemo: boolean;
}

export interface BackupQuestion {
  /** 1-based word position. */
  position: number;
  options: string[];
}

export interface BackupChallenge {
  draftId: string;
  questions: BackupQuestion[];
}

export interface BackupAnswer {
  position: number;
  word: string;
}

export interface RecoveryPhraseReveal {
  words: string[];
  isDemo: boolean;
}

// ---------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------

export interface SendDraft {
  accountId: string;
  chainId: number;
  tokenId: string;
  to: Address;
  /** Decimal string in token units. */
  amount: string;
}

export interface SubmittedTx {
  /** Pass to getTransactionStatus. Opaque: do not parse it. */
  txId: string;
  /** On-chain transaction hash, for display, copying or an explorer link. */
  hash: Hex;
}

export type FailureReason = 'reverted' | 'droppedByNetwork' | 'unknown';

export type TxStatus = { hash: Hex } & (
  | { state: 'pending' }
  | { state: 'success' }
  | { state: 'failed'; reason: FailureReason }
);

// ---------------------------------------------------------------------------
// Request review (what the approval screens render)
// ---------------------------------------------------------------------------

export interface SiteInfo {
  /** Full origin, e.g. "https://app.example.org". This is what the user must check. */
  origin: string;
  /** Already connected to this wallet. */
  isConnected: boolean;
}

export interface TokenRef {
  symbol: string;
  name: string;
  contract: Address;
}

export type Allowance = { kind: 'limited'; amount: string } | { kind: 'unlimited' };

/** One-line summary of what the request does. */
export type ActionSummary =
  | { type: 'nativeTransfer'; amount: string; symbol: string }
  | { type: 'tokenTransfer'; amount: string; token: TokenRef }
  | { type: 'tokenApproval'; token: TokenRef; allowance: Allowance }
  | { type: 'nftApprovalForAll'; collection: string }
  /** Decoded call to a contract whose effect we cannot describe. */
  | { type: 'contractInteraction'; method: string }
  /** Could not decode at all. Must be shown as "cannot verify", never as harmless. */
  | { type: 'unknown' };

export interface AssetChange {
  direction: 'out' | 'in';
  symbol: string;
  amount: string;
  fiat: string | null;
}

export type AssetChangeEstimate =
  | { status: 'known'; changes: AssetChange[] }
  | { status: 'unknown' };

/** Rights given to someone else (no asset moves now, but it can move later). */
export type PermissionGrant =
  | {
      kind: 'token';
      token: TokenRef;
      allowance: Allowance;
      spender: Address;
      /** Unix ms. null = no expiry. */
      expiresAt: number | null;
    }
  | { kind: 'nftCollection'; collection: string; operator: Address };

export type CounterpartyRole = 'recipient' | 'spender' | 'operator' | 'contract';

export interface Counterparty {
  address: Address;
  role: CounterpartyRole;
  /** Name from a trusted list, null if unknown. */
  label: string | null;
  kind: 'account' | 'contract' | 'unknown';
  /** Source code / identity verified by a trusted list. */
  verified: boolean;
  /** This account has never interacted with this address. */
  firstInteraction: boolean;
}

export interface FeeEstimate {
  amount: string;
  symbol: string;
  fiat: string | null;
}

export type WarningCode =
  | 'unlimitedApproval'
  | 'nftApprovalForAll'
  | 'undecodableData'
  | 'permitSignature'
  | 'unverifiedContract'
  | 'uninterpretedTypedData'
  | 'unreadableMessage'
  | 'loginDomainMismatch';

export interface ReviewWarning {
  code: WarningCode;
  severity: 'danger' | 'caution';
}

/** A request shown in the transaction-style review layout. */
export interface TransactionReview {
  /** null = started inside the wallet (our own send screen). */
  site: SiteInfo | null;
  account: Account;
  network: Network;
  action: ActionSummary;
  assetChanges: AssetChangeEstimate;
  permissions: PermissionGrant[];
  counterparty: Counterparty | null;
  /** null = no network fee (signature only). */
  fee: FeeEstimate | null;
  warnings: ReviewWarning[];
  /** Raw call data, shown collapsed for anyone who wants to check it. */
  rawData: { selector: string | null; data: Hex } | null;
}

/** EIP-712 data flattened into a tree for display. */
export interface DataNode {
  key: string;
  value?: string;
  children?: DataNode[];
}

export interface TypedDataView {
  domain: {
    name: string | null;
    version: string | null;
    chainId: number | null;
    verifyingContract: Address | null;
  };
  primaryType: string;
  message: DataNode[];
}

export type MessageContent = { kind: 'text'; text: string } | { kind: 'hex'; hex: Hex };

export interface LoginInterpretation {
  /** Domain written inside the message. */
  domain: string;
  /** The message domain matches the requesting origin. */
  matchesOrigin: boolean;
}

interface RequestBase {
  id: string;
  /** Unix ms */
  receivedAt: number;
}

export type PendingRequest =
  | (RequestBase & {
      type: 'connect';
      site: SiteInfo;
      /** Accounts the user may choose from. */
      accounts: Account[];
      suggestedAccountIds: string[];
    })
  | (RequestBase & { type: 'transaction'; review: TransactionReview })
  /** EIP-2612 / Permit2 style signature: shown as a token approval, not a message. */
  | (RequestBase & { type: 'permit'; review: TransactionReview; typedData: TypedDataView })
  | (RequestBase & {
      type: 'personalSign';
      site: SiteInfo;
      account: Account;
      message: MessageContent;
      login: LoginInterpretation | null;
      warnings: ReviewWarning[];
    })
  | (RequestBase & {
      type: 'typedData';
      site: SiteInfo;
      account: Account;
      network: Network;
      typedData: TypedDataView;
      warnings: ReviewWarning[];
    })
  | (RequestBase & {
      type: 'addChain';
      site: SiteInfo;
      network: AddNetworkInput;
      alreadyAdded: boolean;
    })
  | (RequestBase & { type: 'switchChain'; site: SiteInfo; from: Network; to: Network });

export type PendingRequestType = PendingRequest['type'];

export type RequestDecision =
  | { approve: false }
  | { approve: true; /** For connect requests. */ accountIds?: string[] };
