/**
 * The real wallet behind the UI. Implements the WalletClient interface the UI uses (the mock
 * implements it too). In the Chrome extension it runs in the background service worker; an app
 * runs it wherever its keys live, with its own `Store`s.
 *
 * KEYS (keep these true when editing):
 * - One 12-word recovery phrase (BIP-39). Accounts are derived from it (BIP-44, m/44'/60'/0'/0/i).
 * - On disk (storage.local) only the phrase encrypted with the user's password (see vault.ts).
 * - While unlocked, the derived AES key sits in memory-only session storage. Locking, auto-lock
 *   and closing the browser drop it. The phrase itself is decrypted only to sign or to show it.
 * - Passwords and phrases are never stored in plain text, logged, or put into error messages.
 *
 * Balances, fees and sending go through chain.ts, which checks the chain id, addresses,
 * amounts and balance + fee before anything is signed.
 *
 * Native coin received is listed only on chains with an indexer (packages/indexer, KNOWN_INDEXERS).
 *
 * Not done yet: dApp connections and signing requests (the queue is always empty), and fiat prices.
 */
import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { HDKey, hdKeyToAccount, mnemonicToAccount } from 'viem/accounts';
import {
  createWallet as openCoreWallet,
  WalletError as CoreWalletError,
  type Wallet as CoreWallet,
} from '../chain';
import type { WalletClient } from '../client';
import type { Store } from '../store';
import { WalletError } from '../errors';
import {
  AUTO_LOCK_OPTIONS,
  type Account,
  type AccountDiscovery,
  type AccountsState,
  type ActivityItem,
  type ActivityList,
  type ActivityStatus,
  type AddNetworkInput,
  type BackupAnswer,
  type BackupChallenge,
  type ConnectedSite,
  type FailureReason,
  type Language,
  type Network,
  type NetworksState,
  type NewWalletDraft,
  type PendingRequest,
  type Portfolio,
  type RecoveryPhraseReveal,
  type RequestDecision,
  type SendDraft,
  type Settings,
  type SubmittedTx,
  type TokenBalance,
  type TokenInfo,
  type TokenRef,
  type TransactionReview,
  type TxStatus,
  type WalletStatus,
} from '../types';
import { fetchReceivedCoins } from './indexer';
import {
  BUILTIN_NETWORKS,
  DEFAULT_CHAIN_ID,
  DISCOVERY_CHAIN_IDS,
  KNOWN_INDEXERS,
  KNOWN_TOKENS,
  type KnownToken,
} from './networks';
import {
  encryptVault,
  openVaultWithPassword,
  openVaultWithSessionKey,
  WrongPasswordError,
  type EncryptedVault,
} from './vault';

export interface WalletServiceDeps {
  /** Kept on disk: the encrypted vault and non-secret state. */
  local: Store;
  /** Memory only, gone when the browser closes: the unlocked key and wallets being created. */
  session: Store;
  defaultLanguage: Language;
  now?: () => number;
  /** Tests point these at their own chain. Defaults: networks.ts. */
  builtinNetworks?: readonly Network[];
  knownTokens?: Record<number, readonly KnownToken[]>;
  /** Indexer base URLs by chain id, for native coin received. Default: KNOWN_INDEXERS. */
  indexers?: Record<number, string>;
  defaultChainId?: number;
  /** Networks discoverAccounts checks. Default: DISCOVERY_CHAIN_IDS. */
  discoveryChainIds?: readonly number[];
}

const LOCAL_KEY = 'wallet:state:v1';
const SESSION_KEY = 'wallet:session:v1';
const MIN_PASSWORD_LENGTH = 8;
const PHRASE_WORDS = 12;
const BACKUP_QUESTIONS = 3;
const ACTIVITY_LIMIT = 200;
/** discoverAccounts checks at most this many new addresses per call. */
const DISCOVERY_LIMIT = 20;
/** Token labels come from the contract, so anything can be in them. */
const MAX_SYMBOL = 11;
const MAX_TOKEN_NAME = 40;
/** A sent transaction the node no longer knows after this long is reported as dropped. */
const DROPPED_AFTER_MS = 10 * 60_000;
/** Error names (viem) that mean the RPC node could not be reached. */
const UNREACHABLE = new Set(['HttpRequestError', 'TimeoutError', 'WebSocketRequestError']);

type Hex = `0x${string}`;

interface TxRecord {
  id: string;
  chainId: number;
  accountId: string;
  hash: Hex;
  to: string;
  amount: string;
  symbol: string;
  timestamp: number;
  status: ActivityStatus;
  failure: FailureReason | null;
}

/** Everything on disk. Only `vault` is sensitive, and it is encrypted. */
interface LocalState {
  vault: EncryptedVault | null;
  accounts: Account[];
  selectedAccountId: string;
  selectedChainId: number;
  customNetworks: Network[];
  /** Tokens the user added, by chain id. Missing in state saved before this existed. */
  customTokens?: Record<string, KnownToken[]>;
  settings: Settings;
  activity: TxRecord[];
}

interface Draft {
  mnemonic: string;
  vault: EncryptedVault;
  sessionKey: string;
  /** 1-based word positions the user must confirm. */
  positions: number[];
  verified: boolean;
}

interface SessionState {
  sessionKey: string | null;
  lastActiveAt: number;
  drafts: Record<string, Draft>;
}

/** Uniform random integer in [0, max). */
function randomInt(max: number): number {
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0]! >= limit);
  return buf[0]! % max;
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Account number `index` (1-based) of the phrase: m/44'/60'/0'/0/(index - 1). */
function accountAt(root: HDKey, index: number): Account {
  const { address } = hdKeyToAccount(root, { addressIndex: index - 1 });
  return { id: `acc-${index}`, index, label: null, address };
}

function causedBy(error: unknown, names: Set<string>): boolean {
  for (let e = error, depth = 0; e && depth < 10; e = (e as { cause?: unknown }).cause, depth++) {
    if (names.has((e as { name?: string }).name ?? '')) return true;
  }
  return false;
}

/** Turns wallet-core and viem errors into the UI's error codes. Never copies their messages. */
function toUiError(error: unknown): WalletError {
  if (error instanceof WalletError) return error;
  if (error instanceof CoreWalletError) {
    if (error.code === 'INSUFFICIENT_FUNDS') return new WalletError('INSUFFICIENT_FUNDS');
    if (error.code === 'WRONG_CHAIN') return new WalletError('NETWORK_UNAVAILABLE', 'RPC node is on another chain');
    if (error.code === 'NOT_A_TOKEN') return new WalletError('NOT_A_TOKEN');
    return new WalletError('INVALID_INPUT', error.code);
  }
  if (causedBy(error, UNREACHABLE)) return new WalletError('NETWORK_UNAVAILABLE');
  if (causedBy(error, new Set(['InsufficientFundsError']))) return new WalletError('INSUFFICIENT_FUNDS');
  return new WalletError('UNKNOWN', error instanceof Error ? error.name : undefined);
}

/** Drops control and invisible characters, folds whitespace and caps the length. */
function sameVault(a: EncryptedVault | null, b: EncryptedVault | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function cleanLabel(value: string, max: number): string {
  const text = value.replace(/[\p{C}\s]+/gu, ' ').trim();
  return Array.from(text).slice(0, max).join('').trim();
}

function txStatusOf(record: TxRecord): TxStatus {
  const { hash } = record;
  if (record.status === 'confirmed') return { hash, state: 'success' };
  if (record.status === 'failed') return { hash, state: 'failed', reason: record.failure ?? 'unknown' };
  return { hash, state: 'pending' };
}

export class WalletService implements WalletClient {
  private readonly local: Store;
  private readonly session: Store;
  private readonly defaultLanguage: Language;
  private readonly now: () => number;
  private readonly builtinNetworks: readonly Network[];
  private readonly knownTokens: Record<number, readonly KnownToken[]>;
  private readonly indexers: Record<number, string>;
  private readonly defaultChainId: number;
  private readonly discoveryChainIds: readonly number[];
  /** Read-only wallet-core instances (no key inside), one per network + address. */
  private readonly readers = new Map<string, Promise<CoreWallet>>();
  /** Serializes every read-modify-write of stored state. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(deps: WalletServiceDeps) {
    this.local = deps.local;
    this.session = deps.session;
    this.defaultLanguage = deps.defaultLanguage;
    this.now = deps.now ?? Date.now;
    this.builtinNetworks = deps.builtinNetworks ?? BUILTIN_NETWORKS;
    this.knownTokens = deps.knownTokens ?? KNOWN_TOKENS;
    this.indexers = deps.indexers ?? KNOWN_INDEXERS;
    this.defaultChainId = deps.defaultChainId ?? DEFAULT_CHAIN_ID;
    this.discoveryChainIds = deps.discoveryChainIds ?? DISCOVERY_CHAIN_IDS;
  }

  // -------------------------------------------------------------------------
  // stored state
  // -------------------------------------------------------------------------

  private emptyLocal(settings?: Settings): LocalState {
    return {
      vault: null,
      accounts: [],
      selectedAccountId: '',
      selectedChainId: this.defaultChainId,
      customNetworks: [],
      settings: settings ?? { language: this.defaultLanguage, autoLockMinutes: 15 },
      activity: [],
    };
  }

  private async readLocal(): Promise<LocalState> {
    return (await this.local.get<LocalState>(LOCAL_KEY)) ?? this.emptyLocal();
  }

  private async readSession(): Promise<SessionState> {
    return (await this.session.get<SessionState>(SESSION_KEY)) ?? { sessionKey: null, lastActiveAt: 0, drafts: {} };
  }

  private serialized<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private updateLocal(change: (state: LocalState) => LocalState): Promise<LocalState> {
    return this.serialized(async () => {
      const next = change(await this.readLocal());
      await this.local.set(LOCAL_KEY, next);
      return next;
    });
  }

  private updateSession(change: (state: SessionState) => SessionState): Promise<SessionState> {
    return this.serialized(async () => {
      const next = change(await this.readSession());
      await this.session.set(SESSION_KEY, next);
      return next;
    });
  }

  /** The session key if still unlocked. Applies auto-lock; `touch` counts this call as activity. */
  private sessionKey(touch: boolean): Promise<string | null> {
    return this.serialized(async () => {
      const [local, session] = await Promise.all([this.readLocal(), this.readSession()]);
      if (!session.sessionKey) return null;
      const now = this.now();
      if (now - session.lastActiveAt > local.settings.autoLockMinutes * 60_000) {
        await this.session.set(SESSION_KEY, { ...session, sessionKey: null });
        return null;
      }
      if (touch) await this.session.set(SESSION_KEY, { ...session, lastActiveAt: now });
      return session.sessionKey;
    });
  }

  private async requireWallet(): Promise<LocalState & { vault: EncryptedVault }> {
    const state = await this.readLocal();
    if (!state.vault) throw new WalletError('NOT_FOUND', 'no wallet');
    return state as LocalState & { vault: EncryptedVault };
  }

  private async requireUnlocked(): Promise<{ state: LocalState & { vault: EncryptedVault }; sessionKey: string }> {
    const state = await this.requireWallet();
    const sessionKey = await this.sessionKey(true);
    if (!sessionKey) throw new WalletError('LOCKED');
    return { state, sessionKey };
  }

  private validatePassword(password: string): void {
    if (password.length < MIN_PASSWORD_LENGTH) throw new WalletError('INVALID_INPUT', 'password too short');
  }

  private allNetworks(state: LocalState): Network[] {
    return [...this.builtinNetworks, ...state.customNetworks];
  }

  private findNetwork(state: LocalState, chainId: number): Network {
    const network = this.allNetworks(state).find((n) => n.chainId === chainId);
    if (!network) throw new WalletError('NOT_FOUND', 'network');
    return network;
  }

  private findAccount(state: LocalState, accountId: string): Account {
    const account = state.accounts.find((a) => a.id === accountId);
    if (!account) throw new WalletError('NOT_FOUND', 'account');
    return account;
  }

  /** Built-in tokens first, then the ones the user added. */
  private tokensFor(state: LocalState, chainId: number): (KnownToken & { isCustom: boolean })[] {
    return [
      ...(this.knownTokens[chainId] ?? []).map((t) => ({ ...t, isCustom: false })),
      ...this.customTokensFor(state, chainId).map((t) => ({ ...t, isCustom: true })),
    ];
  }

  /**
   * Tokens the user added, less any that became built-in later: one added by hand before it
   * was built in would otherwise be listed twice.
   */
  private customTokensFor(state: LocalState, chainId: number): KnownToken[] {
    const builtin = new Set((this.knownTokens[chainId] ?? []).map((t) => t.contract.toLowerCase()));
    return (state.customTokens?.[chainId] ?? []).filter((t) => !builtin.has(t.contract.toLowerCase()));
  }

  private findToken(state: LocalState, network: Network, tokenId: string): KnownToken | 'native' {
    if (tokenId === 'native') return 'native';
    const token = this.tokensFor(state, network.chainId).find(
      (t) => t.contract.toLowerCase() === tokenId.toLowerCase(),
    );
    if (!token) throw new WalletError('NOT_FOUND', 'token');
    return token;
  }

  /** wallet-core with only the address: reads balances and quotes fees, cannot sign. */
  private reader(network: Network, address: string): Promise<CoreWallet> {
    const key = `${network.chainId}|${network.rpcUrl}|${address}`;
    let wallet = this.readers.get(key);
    if (!wallet) {
      wallet = openCoreWallet({
        rpcUrl: network.rpcUrl,
        chainId: network.chainId,
        account: { address: address as Hex, type: 'json-rpc' },
      });
      // Do not keep a failed connection around; the next call tries again.
      wallet.catch(() => this.readers.delete(key));
      this.readers.set(key, wallet);
    }
    return wallet;
  }

  /** Saves a new wallet and unlocks it. */
  private async finishWallet(mnemonic: string, vault: EncryptedVault, sessionKey: string): Promise<void> {
    const address = mnemonicToAccount(mnemonic, { addressIndex: 0 }).address;
    const account: Account = { id: 'acc-1', index: 1, label: null, address };
    await this.updateLocal((state) => {
      if (state.vault) throw new WalletError('INVALID_INPUT', 'a wallet already exists');
      return { ...this.emptyLocal(state.settings), vault, accounts: [account], selectedAccountId: account.id };
    });
    await this.updateSession(() => ({ sessionKey, lastActiveAt: this.now(), drafts: {} }));
  }

  private async refreshRecord(record: TxRecord): Promise<TxRecord> {
    if (record.status !== 'pending') return record;
    const state = await this.readLocal();
    const network = this.allNetworks(state).find((n) => n.chainId === record.chainId);
    const account = state.accounts.find((a) => a.id === record.accountId);
    if (!network || !account) return record;

    let next: TxRecord;
    try {
      const check = await (await this.reader(network, account.address)).checkTx(record.hash);
      if (check.state === 'done') {
        next =
          check.status === 'success'
            ? { ...record, status: 'confirmed' }
            : { ...record, status: 'failed', failure: 'reverted' };
      } else if (check.state === 'unknown' && this.now() - record.timestamp > DROPPED_AFTER_MS) {
        next = { ...record, status: 'failed', failure: 'droppedByNetwork' };
      } else {
        return record;
      }
    } catch {
      return record; // node unreachable: still pending as far as we know
    }
    await this.updateLocal((s) => ({ ...s, activity: s.activity.map((r) => (r.id === next.id ? next : r)) }));
    return next;
  }

  // -------------------------------------------------------------------------
  // status and lock
  // -------------------------------------------------------------------------

  async getStatus(): Promise<WalletStatus> {
    const state = await this.readLocal();
    if (!state.vault) return { hasWallet: false, locked: true };
    return { hasWallet: true, locked: !(await this.sessionKey(false)) };
  }

  async unlock(password: string): Promise<void> {
    const state = await this.requireWallet();
    const { sessionKey } = await this.checkPassword(state.vault, password);
    await this.updateSession((s) => ({ ...s, sessionKey, lastActiveAt: this.now() }));
  }

  async lock(): Promise<void> {
    await this.updateSession((s) => ({ ...s, sessionKey: null }));
  }

  /** Throws WRONG_PASSWORD. */
  private async checkPassword(vault: EncryptedVault, password: string) {
    try {
      return await openVaultWithPassword(vault, password);
    } catch (error) {
      if (error instanceof WrongPasswordError) throw new WalletError('WRONG_PASSWORD');
      throw error;
    }
  }

  async resetWallet(password: string): Promise<void> {
    const state = await this.requireWallet();
    await this.checkPassword(state.vault, password);
    await this.updateLocal((s) => {
      // The wallet was replaced in between (e.g. imported in another window): do not delete
      // a wallet this password did not open.
      if (!sameVault(s.vault, state.vault)) throw new WalletError('WRONG_PASSWORD');
      return this.emptyLocal(s.settings);
    });
    await this.updateSession(() => ({ sessionKey: null, lastActiveAt: 0, drafts: {} }));
    this.readers.clear();
  }

  // -------------------------------------------------------------------------
  // onboarding
  // -------------------------------------------------------------------------

  async createWallet(params: { password: string }): Promise<NewWalletDraft> {
    if ((await this.readLocal()).vault) throw new WalletError('INVALID_INPUT', 'a wallet already exists');
    this.validatePassword(params.password);
    const mnemonic = generateMnemonic(wordlist, 128); // 12 words
    const { vault, sessionKey } = await encryptVault(mnemonic, params.password);
    const positions = shuffle(Array.from({ length: PHRASE_WORDS }, (_, i) => i + 1))
      .slice(0, BACKUP_QUESTIONS)
      .sort((a, b) => a - b);
    const draftId = crypto.randomUUID();
    // Only one wallet is created at a time; an abandoned draft is replaced.
    await this.updateSession((s) => ({
      ...s,
      drafts: { [draftId]: { mnemonic, vault, sessionKey, positions, verified: false } },
    }));
    return { draftId, words: mnemonic.split(' '), isDemo: false };
  }

  async getBackupChallenge(draftId: string): Promise<BackupChallenge> {
    const draft = (await this.readSession()).drafts[draftId];
    if (!draft) throw new WalletError('NOT_FOUND', 'draft');
    const words = draft.mnemonic.split(' ');
    return {
      draftId,
      questions: draft.positions.map((position) => {
        const decoys = new Set<string>();
        while (decoys.size < 2) {
          const word = wordlist[randomInt(wordlist.length)]!;
          if (!words.includes(word)) decoys.add(word);
        }
        return { position, options: shuffle([words[position - 1]!, ...decoys]) };
      }),
    };
  }

  async verifyBackup(draftId: string, answers: BackupAnswer[]): Promise<boolean> {
    const session = await this.updateSession((s) => {
      const draft = s.drafts[draftId];
      if (!draft) throw new WalletError('NOT_FOUND', 'draft');
      const words = draft.mnemonic.split(' ');
      const verified = draft.positions.every(
        (p) => answers.find((a) => a.position === p)?.word === words[p - 1],
      );
      return { ...s, drafts: { ...s.drafts, [draftId]: { ...draft, verified } } };
    });
    return session.drafts[draftId]!.verified;
  }

  async completeWalletCreation(draftId: string): Promise<void> {
    const draft = (await this.readSession()).drafts[draftId];
    if (!draft) throw new WalletError('NOT_FOUND', 'draft');
    if (!draft.verified) throw new WalletError('INVALID_INPUT', 'backup not verified');
    await this.finishWallet(draft.mnemonic, draft.vault, draft.sessionKey);
  }

  async importWallet(params: { words: string[]; password: string }): Promise<void> {
    if ((await this.readLocal()).vault) throw new WalletError('INVALID_INPUT', 'a wallet already exists');
    const words = params.words.map((w) => w.trim().toLowerCase());
    // validateMnemonic also checks the BIP-39 checksum word.
    if (![12, 24].includes(words.length) || !validateMnemonic(words.join(' '), wordlist)) {
      throw new WalletError('INVALID_INPUT', 'not a valid recovery phrase');
    }
    this.validatePassword(params.password);
    const mnemonic = words.join(' ');
    const { vault, sessionKey } = await encryptVault(mnemonic, params.password);
    await this.finishWallet(mnemonic, vault, sessionKey);
  }

  // -------------------------------------------------------------------------
  // accounts and networks
  // -------------------------------------------------------------------------

  async getAccounts(): Promise<AccountsState> {
    const { state } = await this.requireUnlocked();
    const selected = state.accounts.find((a) => a.id === state.selectedAccountId) ?? state.accounts[0]!;
    return { accounts: state.accounts, selected };
  }

  async selectAccount(accountId: string): Promise<void> {
    const { state } = await this.requireUnlocked();
    this.findAccount(state, accountId);
    await this.updateLocal((s) => ({ ...s, selectedAccountId: accountId }));
  }

  async addAccount(): Promise<Account> {
    const { state, sessionKey } = await this.requireUnlocked();
    const root = await this.hdRoot(state.vault, sessionKey);
    const index = Math.max(0, ...state.accounts.map((a) => a.index)) + 1;
    const account = accountAt(root, index);
    await this.updateLocal((s) => {
      // Two adds at once: the first one wins, the second just selects it.
      const accounts = s.accounts.some((a) => a.index === index) ? s.accounts : [...s.accounts, account];
      return { ...s, accounts, selectedAccountId: account.id };
    });
    return account;
  }

  async discoverAccounts(): Promise<AccountDiscovery> {
    const { state, sessionKey } = await this.requireUnlocked();
    const root = await this.hdRoot(state.vault, sessionKey);
    const networks = this.discoveryChainIds
      .map((id) => this.allNetworks(state).find((n) => n.chainId === id))
      .filter((n): n is Network => n !== undefined);

    const found: Account[] = [];
    let complete = true;
    const first = Math.max(0, ...state.accounts.map((a) => a.index)) + 1;
    for (let index = first; ; index++) {
      if (index >= first + DISCOVERY_LIMIT) {
        complete = false; // there may be more; "add account" reaches them
        break;
      }
      const account = accountAt(root, index);
      const used = await Promise.all(networks.map((n) => this.hasHistory(state, n, account.address)));
      if (used.includes(true)) {
        found.push(account);
        continue;
      }
      // Stop at the first unused address, like MetaMask. If a network did not answer, that
      // address may have been used there, so the result is not complete.
      if (used.includes(null)) complete = false;
      break;
    }

    if (found.length > 0) {
      await this.updateLocal((s) => {
        const have = new Set(s.accounts.map((a) => a.index));
        const accounts = [...s.accounts, ...found.filter((a) => !have.has(a.index))].sort((a, b) => a.index - b.index);
        return { ...s, accounts };
      });
    }
    return { added: found, complete };
  }

  /** The phrase's HD root, for deriving account addresses. The phrase is not kept. */
  private async hdRoot(vault: EncryptedVault, sessionKey: string): Promise<HDKey> {
    try {
      return HDKey.fromMasterSeed(mnemonicToSeedSync(await openVaultWithSessionKey(vault, sessionKey)));
    } catch (error) {
      if (error instanceof WrongPasswordError) throw new WalletError('LOCKED');
      throw toUiError(error);
    }
  }

  /**
   * true: the address sent a transaction, or holds the coin or a listed token on this network.
   * false: none of that. null: the network could not be read.
   */
  private async hasHistory(state: LocalState, network: Network, address: string): Promise<boolean | null> {
    try {
      const wallet = await this.reader(network, address);
      const [sent, balance] = await Promise.all([wallet.getSentCount(), wallet.getBalance()]);
      if (sent > 0 || balance !== '0') return true;
      const tokens = await Promise.all(
        this.tokensFor(state, network.chainId).map((t) =>
          wallet.getTokenBalance(t.contract).then(
            (b) => b.balance !== '0',
            () => false, // not deployed on this chain
          ),
        ),
      );
      return tokens.includes(true);
    } catch {
      return null;
    }
  }

  async getNetworks(): Promise<NetworksState> {
    const { state } = await this.requireUnlocked();
    const networks = this.allNetworks(state);
    const selected = networks.find((n) => n.chainId === state.selectedChainId) ?? networks[0]!;
    return { networks, selected };
  }

  async selectNetwork(chainId: number): Promise<void> {
    const { state } = await this.requireUnlocked();
    this.findNetwork(state, chainId);
    await this.updateLocal((s) => ({ ...s, selectedChainId: chainId }));
  }

  async addNetwork(input: AddNetworkInput): Promise<Network> {
    await this.requireUnlocked();
    const valid =
      Number.isInteger(input.chainId) &&
      input.chainId > 0 &&
      input.name.trim().length > 0 &&
      input.nativeSymbol.trim().length > 0 &&
      /^https:\/\//.test(input.rpcUrl);
    if (!valid) throw new WalletError('INVALID_INPUT', 'network fields');
    const network: Network = {
      ...input,
      name: input.name.trim(),
      nativeSymbol: input.nativeSymbol.trim(),
      isTestnet: false,
      isCustom: true,
    };
    await this.updateLocal((s) => {
      if (this.allNetworks(s).some((n) => n.chainId === input.chainId)) {
        throw new WalletError('INVALID_INPUT', 'duplicate chain id');
      }
      return { ...s, customNetworks: [...s.customNetworks, network] };
    });
    return network;
  }

  async removeNetwork(chainId: number): Promise<void> {
    await this.requireUnlocked();
    await this.updateLocal((s) => {
      if (!s.customNetworks.some((n) => n.chainId === chainId)) {
        throw new WalletError('INVALID_INPUT', 'only custom networks can be removed');
      }
      return {
        ...s,
        customNetworks: s.customNetworks.filter((n) => n.chainId !== chainId),
        customTokens: Object.fromEntries(
          Object.entries(s.customTokens ?? {}).filter(([id]) => Number(id) !== chainId),
        ),
        selectedChainId: s.selectedChainId === chainId ? this.defaultChainId : s.selectedChainId,
      };
    });
  }

  // -------------------------------------------------------------------------
  // assets
  // -------------------------------------------------------------------------

  async getPortfolio(accountId: string, chainId: number): Promise<Portfolio> {
    const { state } = await this.requireUnlocked();
    const account = this.findAccount(state, accountId);
    const network = this.findNetwork(state, chainId);
    try {
      const wallet = await this.reader(network, account.address);
      const nativeBalance = await wallet.getBalance();
      const tokens = await Promise.all(
        this.tokensFor(state, chainId).map(async (t): Promise<TokenBalance | null> => {
          try {
            const { balance } = await wallet.getTokenBalance(t.contract);
            return {
              id: t.contract.toLowerCase(),
              symbol: t.symbol,
              name: t.name,
              balance,
              fiatValue: null,
              isNative: false,
              contract: t.contract,
              isCustom: t.isCustom,
            };
          } catch {
            return null; // e.g. the token is not deployed on this chain (yet)
          }
        }),
      );
      return {
        totalFiat: '0.00', // no price source yet
        nativeSymbol: network.nativeSymbol,
        nativeBalance,
        tokens: [
          {
            id: 'native',
            symbol: network.nativeSymbol,
            name: network.nativeSymbol,
            balance: nativeBalance,
            fiatValue: null,
            isNative: true,
            contract: null,
            isCustom: false,
          },
          ...tokens.filter((t) => t !== null),
        ],
      };
    } catch (error) {
      throw toUiError(error);
    }
  }

  async lookupToken(accountId: string, chainId: number, contract: string): Promise<TokenInfo> {
    const { state } = await this.requireUnlocked();
    const account = this.findAccount(state, accountId);
    const network = this.findNetwork(state, chainId);
    return this.readTokenInfo(state, network, account.address, contract);
  }

  async addToken(chainId: number, contract: string): Promise<TokenRef> {
    const { state } = await this.requireUnlocked();
    const network = this.findNetwork(state, chainId);
    const account = this.findAccount(state, state.selectedAccountId);
    // Read again here: what the UI showed is not trusted to be what is on-chain.
    const info = await this.readTokenInfo(state, network, account.address, contract);
    const token: KnownToken = { symbol: info.symbol, name: info.name, contract: info.contract as Hex };
    await this.updateLocal((s) => {
      if (this.tokensFor(s, chainId).some((t) => t.contract.toLowerCase() === token.contract.toLowerCase())) {
        throw new WalletError('ALREADY_ADDED');
      }
      const custom = s.customTokens ?? {};
      return { ...s, customTokens: { ...custom, [chainId]: [...(custom[chainId] ?? []), token] } };
    });
    return token;
  }

  async getCustomTokens(chainId: number): Promise<TokenRef[]> {
    const { state } = await this.requireUnlocked();
    return this.customTokensFor(state, chainId);
  }

  async removeToken(chainId: number, contract: string): Promise<void> {
    await this.requireUnlocked();
    await this.updateLocal((s) => {
      const list = this.customTokensFor(s, chainId);
      const next = list.filter((t) => t.contract.toLowerCase() !== contract.toLowerCase());
      if (next.length === list.length) throw new WalletError('NOT_FOUND', 'token');
      return { ...s, customTokens: { ...s.customTokens, [chainId]: next } };
    });
  }

  private async readTokenInfo(state: LocalState, network: Network, owner: string, contract: string): Promise<TokenInfo> {
    const exists = (address: string) =>
      this.tokensFor(state, network.chainId).some((t) => t.contract.toLowerCase() === address.toLowerCase());
    if (exists(contract)) throw new WalletError('ALREADY_ADDED');
    let info;
    try {
      info = await (await this.reader(network, owner)).getTokenInfo(contract);
    } catch (error) {
      throw toUiError(error);
    }
    const symbol = cleanLabel(info.symbol, MAX_SYMBOL) || '?';
    return {
      contract: info.address,
      symbol,
      name: cleanLabel(info.name, MAX_TOKEN_NAME) || symbol,
      decimals: info.decimals,
      balance: info.balance,
    };
  }

  /**
   * Sends made from this wallet, tokens received (from the node's logs) and, where the chain has
   * an indexer, native coin received. Newest first.
   */
  async getActivity(accountId: string, chainId: number): Promise<ActivityList> {
    const { state } = await this.requireUnlocked();
    const account = this.findAccount(state, accountId);
    const network = this.findNetwork(state, chainId);
    const records = state.activity.filter((r) => r.accountId === accountId && r.chainId === chainId);
    const [fresh, tokens, coins] = await Promise.all([
      Promise.all(records.map((r) => this.refreshRecord(r))),
      this.receivedTokens(state, network, account.address),
      this.receivedCoins(network, account.address),
    ]);
    const sent: ActivityItem[] = fresh.map((r) => ({
      id: r.id,
      kind: 'send',
      status: r.status,
      timestamp: r.timestamp,
      amount: r.amount,
      symbol: r.symbol,
      counterparty: r.to,
      hash: r.hash,
    }));
    return {
      items: [...sent, ...(tokens ?? []), ...(coins ?? [])].sort((a, b) => b.timestamp - a.timestamp),
      receivedUnavailable: tokens === null || coins === null,
    };
  }

  /** [] when the chain has no indexer; null when it cannot be reached or answers wrongly. */
  private async receivedCoins(network: Network, address: string): Promise<ActivityItem[] | null> {
    const indexerUrl = this.indexers[network.chainId];
    if (!indexerUrl) return [];
    try {
      const coins = await fetchReceivedCoins(indexerUrl, network.chainId, address);
      return coins.map((c) => ({
        // Not `${chainId}:${hash}`: a send to one's own address is listed both ways under that hash.
        id: `${network.chainId}:${c.hash}:coin`,
        kind: 'receive',
        status: 'confirmed',
        timestamp: c.timestamp,
        amount: c.amount,
        symbol: network.nativeSymbol,
        counterparty: c.from,
        hash: c.hash,
      }));
    } catch {
      return null;
    }
  }

  /** null when the node cannot answer (offline, or it refuses a whole-chain log query). */
  private async receivedTokens(state: LocalState, network: Network, address: string): Promise<ActivityItem[] | null> {
    const tokens = this.tokensFor(state, network.chainId);
    const symbolOf = new Map(tokens.map((t) => [t.contract.toLowerCase(), t.symbol]));
    try {
      const transfers = await (await this.reader(network, address)).getIncomingTokenTransfers(
        tokens.map((t) => t.contract),
      );
      return transfers.map((t) => ({
        id: `${network.chainId}:${t.hash}:${t.logIndex}`,
        kind: 'receive',
        status: 'confirmed',
        timestamp: t.timestamp,
        amount: t.amount,
        symbol: symbolOf.get(t.token.toLowerCase()) ?? '?',
        counterparty: t.from,
        hash: t.hash,
      }));
    } catch {
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // sending
  // -------------------------------------------------------------------------

  async reviewSend(draft: SendDraft): Promise<TransactionReview> {
    const { state } = await this.requireUnlocked();
    const account = this.findAccount(state, draft.accountId);
    const network = this.findNetwork(state, draft.chainId);
    const token = this.findToken(state, network, draft.tokenId);

    let maxFee: string;
    try {
      const wallet = await this.reader(network, account.address);
      ({ maxFee } =
        token === 'native'
          ? await wallet.quoteCoin(draft.to, draft.amount)
          : await wallet.quoteToken(token.contract, draft.to, draft.amount));
    } catch (error) {
      throw toUiError(error);
    }

    const to = draft.to.toLowerCase();
    const symbol = token === 'native' ? network.nativeSymbol : token.symbol;
    const sentBefore = state.activity.some(
      (r) => r.chainId === network.chainId && r.accountId === account.id && r.to.toLowerCase() === to,
    );
    return {
      site: null,
      account,
      network,
      action:
        token === 'native'
          ? { type: 'nativeTransfer', amount: draft.amount, symbol }
          : {
              type: 'tokenTransfer',
              amount: draft.amount,
              token: { symbol, name: token.name, contract: token.contract },
            },
      assetChanges: {
        status: 'known',
        changes: [{ direction: 'out', symbol, amount: draft.amount, fiat: null }],
      },
      permissions: [],
      counterparty: {
        address: to,
        role: 'recipient',
        label: null,
        kind: 'unknown',
        verified: false,
        firstInteraction: !sentBefore,
      },
      // The most it can cost; the actual fee is usually lower.
      fee: { amount: maxFee, symbol: network.nativeSymbol, fiat: null },
      warnings: [],
      rawData: null,
    };
  }

  async submitSend(draft: SendDraft): Promise<SubmittedTx> {
    const { state, sessionKey } = await this.requireUnlocked();
    const account = this.findAccount(state, draft.accountId);
    const network = this.findNetwork(state, draft.chainId);
    const token = this.findToken(state, network, draft.tokenId);

    let hash: Hex;
    try {
      const mnemonic = await openVaultWithSessionKey(state.vault, sessionKey);
      const signer = mnemonicToAccount(mnemonic, { addressIndex: account.index - 1 });
      if (signer.address !== account.address) throw new WalletError('UNKNOWN', 'account does not match vault');
      // A signing wallet is made per send and not kept.
      const wallet = await openCoreWallet({ rpcUrl: network.rpcUrl, chainId: network.chainId, account: signer });
      hash =
        token === 'native'
          ? await wallet.sendCoin(draft.to, draft.amount)
          : await wallet.sendToken(token.contract, draft.to, draft.amount);
    } catch (error) {
      if (error instanceof WrongPasswordError) throw new WalletError('LOCKED');
      throw toUiError(error);
    }

    const record: TxRecord = {
      id: `${network.chainId}:${hash}`,
      chainId: network.chainId,
      accountId: account.id,
      hash,
      to: draft.to,
      amount: draft.amount,
      symbol: token === 'native' ? network.nativeSymbol : token.symbol,
      timestamp: this.now(),
      status: 'pending',
      failure: null,
    };
    await this.updateLocal((s) => ({ ...s, activity: [record, ...s.activity].slice(0, ACTIVITY_LIMIT) }));
    return { txId: record.id, hash };
  }

  async getTransactionStatus(txId: string): Promise<TxStatus> {
    const state = await this.requireWallet();
    const record = state.activity.find((r) => r.id === txId);
    if (!record) throw new WalletError('NOT_FOUND', 'tx');
    return txStatusOf(await this.refreshRecord(record));
  }

  // -------------------------------------------------------------------------
  // site requests and connected sites (not implemented yet: no dApp provider)
  // -------------------------------------------------------------------------

  async getPendingRequests(): Promise<PendingRequest[]> {
    await this.requireUnlocked();
    return [];
  }

  async resolveRequest(_requestId: string, _decision: RequestDecision): Promise<void> {
    throw new WalletError('NOT_FOUND', 'request');
  }

  async getConnectedSites(): Promise<ConnectedSite[]> {
    await this.requireUnlocked();
    return [];
  }

  async disconnectSite(_origin: string): Promise<void> {
    await this.requireUnlocked();
  }

  // -------------------------------------------------------------------------
  // settings
  // -------------------------------------------------------------------------

  async getSettings(): Promise<Settings> {
    return (await this.readLocal()).settings;
  }

  async updateSettings(patch: Partial<Settings>): Promise<Settings> {
    const next = await this.updateLocal((s) => {
      const settings: Settings = { ...s.settings };
      if (patch.language === 'ko' || patch.language === 'en') settings.language = patch.language;
      if (patch.autoLockMinutes !== undefined) {
        if (!AUTO_LOCK_OPTIONS.includes(patch.autoLockMinutes)) throw new WalletError('INVALID_INPUT', 'auto lock');
        settings.autoLockMinutes = patch.autoLockMinutes;
      }
      return { ...s, settings };
    });
    return next.settings;
  }

  async revealRecoveryPhrase(password: string): Promise<RecoveryPhraseReveal> {
    const { state } = await this.requireUnlocked();
    const { secret } = await this.checkPassword(state.vault, password);
    return { words: secret.split(' '), isDemo: false };
  }
}
