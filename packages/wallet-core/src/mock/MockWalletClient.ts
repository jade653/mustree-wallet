/**
 * Fake WalletClient for the UI shell.
 *
 * SECURITY NOTES (keep these true when editing):
 * - Passwords and recovery phrases passed in are checked for shape and then dropped.
 *   They are never stored, logged, or copied into errors.
 * - Only non-sensitive preferences are persisted (see PersistedMockState).
 * - No network access of any kind.
 */
import type { Store } from '../store';
import type { WalletClient } from '../client';
import { WalletError } from '../errors';
import type {
  Account,
  AccountDiscovery,
  AccountsState,
  ActivityList,
  AddNetworkInput,
  BackupAnswer,
  BackupChallenge,
  ConnectedSite,
  Hex,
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
  TokenBalance,
  TokenInfo,
  TokenRef,
  TransactionReview,
  TxStatus,
  WalletStatus,
} from '../types';
import { AUTO_LOCK_OPTIONS } from '../types';
import type { MockDevControls, MockDevState } from './dev-controls';
import {
  ACCOUNT_MULTIPLIER,
  ACCOUNTS,
  activityFor,
  BUILTIN_NETWORKS,
  DECOY_WORDS,
  DEFAULT_ACCOUNT,
  DEFAULT_NETWORK,
  DEMO_PASSWORD,
  DEMO_WORDS,
  defaultConnectedSites,
  defaultSettings,
  ETH_PRICE,
  HOLDINGS,
  KNOWN_COUNTERPARTIES,
  priceOf,
} from './fixtures';
import { buildMockRequest, type MockRequestKind } from './requests';

const STORE_KEY = 'demo-wallet:mock-state:v1';
const TX_PENDING_MS = 2500;
const SEND_FEE_ETH = 0.00021;
const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const WORD_RE = /^[a-z]+$/;
const MIN_PASSWORD_LENGTH = 8;

/** Everything persisted by the mock. Nothing here is secret. */
interface PersistedMockState {
  hasWallet: boolean;
  selectedAccountId: string;
  selectedChainId: number;
  customNetworks: Network[];
  /** By chain id. Missing in state saved before tokens could be added. */
  customTokens?: Record<string, TokenRef[]>;
  /** Accounts made with addAccount, after the fixture ones. Missing in older saved state. */
  extraAccounts?: Account[];
  connectedSites: ConnectedSite[];
  settings: Settings;
}

function initialState(hasWallet: boolean): PersistedMockState {
  return {
    hasWallet,
    selectedAccountId: DEFAULT_ACCOUNT.id,
    selectedChainId: DEFAULT_NETWORK.chainId,
    customNetworks: [],
    // Listed so that save() (a merge) clears them on reset and import.
    customTokens: {},
    extraAccounts: [],
    connectedSites: defaultConnectedSites(Date.now()),
    settings: defaultSettings(),
  };
}

/** Random 32-byte hex, shaped like a transaction hash. */
function fakeHash(): Hex {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function isPositiveDecimal(value: string): boolean {
  return /^\d+(\.\d+)?$/.test(value) && Number(value) > 0;
}

/** Trims float noise for display strings. */
function toDecimalString(value: number, maxDecimals = 6): string {
  return Number(value.toFixed(maxDecimals)).toString();
}

export class MockWalletClient implements WalletClient {
  readonly dev: MockDevControls;

  private state: PersistedMockState | null = null;
  private locked = true;
  private latencyMs = 300;
  private failLoads = false;
  private failNextSend = false;
  private readonly drafts = new Map<string, { verified: boolean }>();
  private readonly pending: PendingRequest[] = [];
  private readonly txs = new Map<string, { createdAt: number; willFail: boolean; hash: Hex }>();

  constructor(private readonly store: Store) {
    this.dev = this.createDevControls();
  }

  // -------------------------------------------------------------------------
  // internals
  // -------------------------------------------------------------------------

  private async load(): Promise<PersistedMockState> {
    if (!this.state) {
      const saved = await this.store.get<PersistedMockState>(STORE_KEY);
      this.state = saved ?? initialState(false);
    }
    return this.state;
  }

  private async save(patch: Partial<PersistedMockState>): Promise<PersistedMockState> {
    const next = { ...(await this.load()), ...patch };
    this.state = next;
    await this.store.set(STORE_KEY, next);
    return next;
  }

  private async latency(): Promise<void> {
    if (this.latencyMs > 0) await wait(this.latencyMs);
  }

  private async requireUnlocked(): Promise<PersistedMockState> {
    const state = await this.load();
    if (!state.hasWallet) throw new WalletError('NOT_FOUND', 'no wallet');
    if (this.locked) throw new WalletError('LOCKED');
    return state;
  }

  private allNetworks(state: PersistedMockState): Network[] {
    return [...BUILTIN_NETWORKS, ...state.customNetworks];
  }

  private findNetwork(state: PersistedMockState, chainId: number): Network {
    const network = this.allNetworks(state).find((n) => n.chainId === chainId);
    if (!network) throw new WalletError('NOT_FOUND', 'network');
    return network;
  }

  private accountsOf(state: PersistedMockState): Account[] {
    return [...ACCOUNTS, ...(state.extraAccounts ?? [])];
  }

  private findAccount(state: PersistedMockState, accountId: string): Account {
    const account = this.accountsOf(state).find((a) => a.id === accountId);
    if (!account) throw new WalletError('NOT_FOUND', 'account');
    return account;
  }

  private buildPortfolio(accountId: string, network: Network): Portfolio {
    const multiplier = ACCOUNT_MULTIPLIER[accountId] ?? 0;
    const seeds = HOLDINGS[network.chainId] ?? [];
    const priced = (symbol: string, amount: number) => {
      const price = priceOf(symbol);
      return network.isTestnet || price === null ? null : amount * price;
    };

    const tokens: TokenBalance[] = [];
    let nativeBalance = 0;
    for (const seed of seeds) {
      const amount = seed.balance * multiplier;
      if (amount <= 0) continue;
      if (seed.token === 'native') {
        nativeBalance = amount;
        const fiat = priced('ETH', amount);
        tokens.push({
          id: 'native',
          symbol: network.nativeSymbol,
          name: network.nativeSymbol,
          balance: toDecimalString(amount),
          fiatValue: fiat === null ? null : fiat.toFixed(2),
          isNative: true,
          contract: null,
          isCustom: false,
        });
      } else {
        const fiat = priced(seed.token.symbol, amount);
        tokens.push({
          id: seed.token.contract,
          symbol: seed.token.symbol,
          name: seed.token.name,
          balance: toDecimalString(amount),
          fiatValue: fiat === null ? null : fiat.toFixed(2),
          isNative: false,
          contract: seed.token.contract,
          isCustom: false,
        });
      }
    }
    for (const token of this.state?.customTokens?.[network.chainId] ?? []) {
      tokens.push({ id: token.contract, ...token, balance: '0', fiatValue: null, isNative: false, isCustom: true });
    }
    const totalFiat = tokens.reduce((sum, t) => sum + (t.fiatValue ? Number(t.fiatValue) : 0), 0);
    return {
      totalFiat: totalFiat.toFixed(2),
      nativeSymbol: network.nativeSymbol,
      nativeBalance: toDecimalString(nativeBalance),
      tokens,
    };
  }

  private validatePassword(password: string): void {
    if (password.length < MIN_PASSWORD_LENGTH) throw new WalletError('INVALID_INPUT', 'password too short');
  }

  // -------------------------------------------------------------------------
  // status and lock
  // -------------------------------------------------------------------------

  async getStatus(): Promise<WalletStatus> {
    const state = await this.load();
    return { hasWallet: state.hasWallet, locked: !state.hasWallet || this.locked };
  }

  async unlock(password: string): Promise<void> {
    await this.latency();
    const state = await this.load();
    if (!state.hasWallet) throw new WalletError('NOT_FOUND', 'no wallet');
    // Compared and dropped. Never stored.
    if (password !== DEMO_PASSWORD) throw new WalletError('WRONG_PASSWORD');
    this.locked = false;
  }

  async lock(): Promise<void> {
    this.locked = true;
  }

  async resetWallet(password: string): Promise<void> {
    await this.latency();
    const state = await this.load();
    if (!state.hasWallet) throw new WalletError('NOT_FOUND', 'no wallet');
    if (password !== DEMO_PASSWORD) throw new WalletError('WRONG_PASSWORD');
    this.locked = true;
    this.txs.clear();
    await this.save({ ...initialState(false), settings: state.settings });
  }

  // -------------------------------------------------------------------------
  // onboarding
  // -------------------------------------------------------------------------

  async createWallet(params: { password: string }): Promise<NewWalletDraft> {
    await this.latency();
    this.validatePassword(params.password);
    // The demo ignores the password. The real wallet encrypts the vault with it.
    const draftId = `draft-${Date.now().toString(36)}`;
    this.drafts.set(draftId, { verified: false });
    return { draftId, words: [...DEMO_WORDS], isDemo: true };
  }

  async getBackupChallenge(draftId: string): Promise<BackupChallenge> {
    await this.latency();
    if (!this.drafts.has(draftId)) throw new WalletError('NOT_FOUND', 'draft');
    const positions = [3, 7, 11];
    return {
      draftId,
      questions: positions.map((position, i) => {
        const correct = DEMO_WORDS[position - 1] ?? '';
        const decoys = DECOY_WORDS.slice(i * 3, i * 3 + 2);
        // Put the correct answer at a different place for each question.
        const options = [...decoys];
        options.splice(i % 3, 0, correct);
        return { position, options };
      }),
    };
  }

  async verifyBackup(draftId: string, answers: BackupAnswer[]): Promise<boolean> {
    await this.latency();
    const draft = this.drafts.get(draftId);
    if (!draft) throw new WalletError('NOT_FOUND', 'draft');
    const ok =
      answers.length > 0 && answers.every((a) => DEMO_WORDS[a.position - 1] === a.word);
    draft.verified = ok;
    return ok;
  }

  async completeWalletCreation(draftId: string): Promise<void> {
    await this.latency();
    const draft = this.drafts.get(draftId);
    if (!draft?.verified) throw new WalletError('INVALID_INPUT', 'backup not verified');
    this.drafts.delete(draftId);
    await this.save({ ...initialState(true), settings: (await this.load()).settings });
  }

  async importWallet(params: { words: string[]; password: string }): Promise<void> {
    await this.latency();
    const { words } = params;
    if (![12, 24].includes(words.length) || !words.every((w) => WORD_RE.test(w))) {
      throw new WalletError('INVALID_INPUT', 'phrase shape');
    }
    this.validatePassword(params.password);
    // Shape checked, then dropped. The demo never keeps or derives anything from it.
    await this.save({ ...initialState(true), settings: (await this.load()).settings });
  }

  // -------------------------------------------------------------------------
  // accounts and networks
  // -------------------------------------------------------------------------

  async getAccounts(): Promise<AccountsState> {
    await this.latency();
    const state = await this.requireUnlocked();
    const accounts = this.accountsOf(state);
    const selected = accounts.find((a) => a.id === state.selectedAccountId) ?? DEFAULT_ACCOUNT;
    return { accounts: accounts.map((a) => ({ ...a })), selected: { ...selected } };
  }

  async selectAccount(accountId: string): Promise<void> {
    const state = await this.requireUnlocked();
    this.findAccount(state, accountId);
    await this.save({ selectedAccountId: accountId });
  }

  async addAccount(): Promise<Account> {
    await this.latency();
    const state = await this.requireUnlocked();
    const index = Math.max(...this.accountsOf(state).map((a) => a.index)) + 1;
    // A random demo address; it has no balance.
    const address = `0x${Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => b.toString(16).padStart(2, '0')).join('')}`;
    const account: Account = { id: `acc-${index}`, index, label: null, address };
    await this.save({ extraAccounts: [...(state.extraAccounts ?? []), account], selectedAccountId: account.id });
    return { ...account };
  }

  /** The demo wallet already lists its used accounts, so there is never anything new. */
  async discoverAccounts(): Promise<AccountDiscovery> {
    await this.latency();
    await this.requireUnlocked();
    return { added: [], complete: true };
  }

  async getNetworks(): Promise<NetworksState> {
    await this.latency();
    const state = await this.requireUnlocked();
    const networks = this.allNetworks(state);
    const selected = networks.find((n) => n.chainId === state.selectedChainId) ?? DEFAULT_NETWORK;
    return { networks, selected };
  }

  async selectNetwork(chainId: number): Promise<void> {
    const state = await this.requireUnlocked();
    this.findNetwork(state, chainId);
    await this.save({ selectedChainId: chainId });
  }

  async addNetwork(input: AddNetworkInput): Promise<Network> {
    await this.latency();
    const state = await this.requireUnlocked();
    const valid =
      Number.isInteger(input.chainId) &&
      input.chainId > 0 &&
      input.name.trim().length > 0 &&
      input.nativeSymbol.trim().length > 0 &&
      /^https:\/\//.test(input.rpcUrl);
    if (!valid) throw new WalletError('INVALID_INPUT', 'network fields');
    if (this.allNetworks(state).some((n) => n.chainId === input.chainId)) {
      throw new WalletError('INVALID_INPUT', 'duplicate chain id');
    }
    const network: Network = {
      ...input,
      name: input.name.trim(),
      nativeSymbol: input.nativeSymbol.trim(),
      isTestnet: false,
      isCustom: true,
    };
    await this.save({ customNetworks: [...state.customNetworks, network] });
    return network;
  }

  async removeNetwork(chainId: number): Promise<void> {
    await this.latency();
    const state = await this.requireUnlocked();
    const target = state.customNetworks.find((n) => n.chainId === chainId);
    if (!target) throw new WalletError('INVALID_INPUT', 'only custom networks can be removed');
    await this.save({
      customNetworks: state.customNetworks.filter((n) => n.chainId !== chainId),
      selectedChainId: state.selectedChainId === chainId ? DEFAULT_NETWORK.chainId : state.selectedChainId,
    });
  }

  // -------------------------------------------------------------------------
  // assets
  // -------------------------------------------------------------------------

  async getPortfolio(accountId: string, chainId: number): Promise<Portfolio> {
    await this.latency();
    const state = await this.requireUnlocked();
    if (this.failLoads) throw new WalletError('NETWORK_UNAVAILABLE');
    return this.buildPortfolio(this.findAccount(state, accountId).id, this.findNetwork(state, chainId));
  }

  async getActivity(accountId: string, chainId: number): Promise<ActivityList> {
    await this.latency();
    await this.requireUnlocked();
    if (this.failLoads) throw new WalletError('NETWORK_UNAVAILABLE');
    const items = (ACCOUNT_MULTIPLIER[accountId] ?? 0) === 0 ? [] : activityFor(chainId, Date.now());
    return { items, receivedUnavailable: false };
  }

  async lookupToken(accountId: string, chainId: number, contract: string): Promise<TokenInfo> {
    await this.latency();
    const state = await this.requireUnlocked();
    const network = this.findNetwork(state, chainId);
    if (!ADDRESS_RE.test(contract)) throw new WalletError('INVALID_INPUT', 'address');
    const listed = this.buildPortfolio(this.findAccount(state, accountId).id, network).tokens;
    if (listed.some((t) => t.contract?.toLowerCase() === contract.toLowerCase())) throw new WalletError('ALREADY_ADDED');
    // Demo rule: addresses ending in 0000 have no token, so the error can be seen.
    if (contract.toLowerCase().endsWith('0000')) throw new WalletError('NOT_A_TOKEN');
    return { contract, symbol: 'DEMO', name: 'Demo Token', decimals: 18, balance: '0' };
  }

  async addToken(chainId: number, contract: string): Promise<TokenRef> {
    const state = await this.requireUnlocked();
    const info = await this.lookupToken(state.selectedAccountId, chainId, contract);
    const token: TokenRef = { symbol: info.symbol, name: info.name, contract: info.contract };
    const custom = state.customTokens ?? {};
    await this.save({ customTokens: { ...custom, [chainId]: [...(custom[chainId] ?? []), token] } });
    return token;
  }

  async getCustomTokens(chainId: number): Promise<TokenRef[]> {
    await this.latency();
    const state = await this.requireUnlocked();
    return state.customTokens?.[chainId] ?? [];
  }

  async removeToken(chainId: number, contract: string): Promise<void> {
    await this.latency();
    const state = await this.requireUnlocked();
    const list = state.customTokens?.[chainId] ?? [];
    const next = list.filter((t) => t.contract.toLowerCase() !== contract.toLowerCase());
    if (next.length === list.length) throw new WalletError('NOT_FOUND', 'token');
    await this.save({ customTokens: { ...state.customTokens, [chainId]: next } });
  }

  // -------------------------------------------------------------------------
  // sending
  // -------------------------------------------------------------------------

  async reviewSend(draft: SendDraft): Promise<TransactionReview> {
    await this.latency();
    const state = await this.requireUnlocked();
    const account = this.findAccount(state, draft.accountId);
    const network = this.findNetwork(state, draft.chainId);
    if (!ADDRESS_RE.test(draft.to) || !isPositiveDecimal(draft.amount)) {
      throw new WalletError('INVALID_INPUT', 'send fields');
    }
    const portfolio = this.buildPortfolio(account.id, network);
    const token = portfolio.tokens.find((t) => t.id === draft.tokenId);
    if (!token) throw new WalletError('NOT_FOUND', 'token');

    const amount = Number(draft.amount);
    const nativeNeeded = SEND_FEE_ETH + (token.isNative ? amount : 0);
    if (amount > Number(token.balance) || nativeNeeded > Number(portfolio.nativeBalance)) {
      throw new WalletError('INSUFFICIENT_FUNDS');
    }

    const price = network.isTestnet ? null : priceOf(token.isNative ? 'ETH' : token.symbol);
    const to = draft.to.toLowerCase();
    return {
      site: null,
      account,
      network,
      action: token.isNative
        ? { type: 'nativeTransfer', amount: draft.amount, symbol: token.symbol }
        : {
            type: 'tokenTransfer',
            amount: draft.amount,
            token: { symbol: token.symbol, name: token.name, contract: token.contract ?? '' },
          },
      assetChanges: {
        status: 'known',
        changes: [
          {
            direction: 'out',
            symbol: token.symbol,
            amount: draft.amount,
            fiat: price === null ? null : (amount * price).toFixed(2),
          },
        ],
      },
      permissions: [],
      counterparty: {
        address: to,
        role: 'recipient',
        label: null,
        kind: 'unknown',
        verified: false,
        firstInteraction: !KNOWN_COUNTERPARTIES.has(to),
      },
      fee: {
        amount: SEND_FEE_ETH.toString(),
        symbol: network.nativeSymbol,
        fiat: network.isTestnet ? null : (SEND_FEE_ETH * ETH_PRICE).toFixed(2),
      },
      warnings: [],
      rawData: null,
    };
  }

  async submitSend(draft: SendDraft): Promise<SubmittedTx> {
    await this.reviewSend(draft);
    const txId = `tx-${Date.now().toString(36)}`;
    const hash = fakeHash();
    this.txs.set(txId, { createdAt: Date.now(), willFail: this.failNextSend, hash });
    this.failNextSend = false;
    return { txId, hash };
  }

  async getTransactionStatus(txId: string): Promise<TxStatus> {
    await this.latency();
    const tx = this.txs.get(txId);
    if (!tx) throw new WalletError('NOT_FOUND', 'tx');
    const { hash } = tx;
    if (Date.now() - tx.createdAt < TX_PENDING_MS) return { hash, state: 'pending' };
    return tx.willFail ? { hash, state: 'failed', reason: 'reverted' } : { hash, state: 'success' };
  }

  // -------------------------------------------------------------------------
  // site requests
  // -------------------------------------------------------------------------

  async getPendingRequests(): Promise<PendingRequest[]> {
    await this.latency();
    await this.requireUnlocked();
    return this.pending.map((r) => structuredClone(r));
  }

  async resolveRequest(requestId: string, decision: RequestDecision): Promise<void> {
    await this.latency();
    const state = await this.requireUnlocked();
    const request = this.pending.find((r) => r.id === requestId);
    if (!request) throw new WalletError('NOT_FOUND', 'request');
    this.pending.splice(this.pending.indexOf(request), 1);
    if (!decision.approve) return;

    switch (request.type) {
      case 'connect': {
        const accountIds = decision.accountIds?.length ? decision.accountIds : request.suggestedAccountIds;
        const others = state.connectedSites.filter((s) => s.origin !== request.site.origin);
        await this.save({
          connectedSites: [...others, { origin: request.site.origin, accountIds, connectedAt: Date.now() }],
        });
        break;
      }
      case 'addChain':
        if (!request.alreadyAdded) {
          await this.save({
            customNetworks: [...state.customNetworks, { ...request.network, isTestnet: false, isCustom: true }],
          });
        }
        break;
      case 'switchChain':
        await this.save({ selectedChainId: request.to.chainId });
        break;
      default:
        // Transactions and signatures: the demo only removes them from the queue.
        break;
    }
  }

  // -------------------------------------------------------------------------
  // connected sites
  // -------------------------------------------------------------------------

  async getConnectedSites(): Promise<ConnectedSite[]> {
    await this.latency();
    const state = await this.requireUnlocked();
    return [...state.connectedSites].sort((a, b) => b.connectedAt - a.connectedAt);
  }

  async disconnectSite(origin: string): Promise<void> {
    await this.latency();
    const state = await this.requireUnlocked();
    await this.save({ connectedSites: state.connectedSites.filter((s) => s.origin !== origin) });
  }

  // -------------------------------------------------------------------------
  // settings
  // -------------------------------------------------------------------------

  async getSettings(): Promise<Settings> {
    return { ...(await this.load()).settings };
  }

  async updateSettings(patch: Partial<Settings>): Promise<Settings> {
    const state = await this.load();
    const next: Settings = { ...state.settings };
    if (patch.language === 'ko' || patch.language === 'en') next.language = patch.language;
    if (patch.autoLockMinutes !== undefined) {
      if (!AUTO_LOCK_OPTIONS.includes(patch.autoLockMinutes)) throw new WalletError('INVALID_INPUT', 'auto lock');
      next.autoLockMinutes = patch.autoLockMinutes;
    }
    await this.save({ settings: next });
    return { ...next };
  }

  async revealRecoveryPhrase(password: string): Promise<RecoveryPhraseReveal> {
    await this.latency();
    await this.requireUnlocked();
    if (password !== DEMO_PASSWORD) throw new WalletError('WRONG_PASSWORD');
    return { words: [...DEMO_WORDS], isDemo: true };
  }

  // -------------------------------------------------------------------------
  // dev controls
  // -------------------------------------------------------------------------

  private createDevControls(): MockDevControls {
    const enqueue = async (kind: MockRequestKind) => {
      const state = await this.load();
      if (!state.hasWallet) throw new WalletError('NOT_FOUND', 'no wallet');
      const networks = this.allNetworks(state);
      this.pending.push(
        buildMockRequest(kind, {
          account: this.accountsOf(state).find((a) => a.id === state.selectedAccountId) ?? DEFAULT_ACCOUNT,
          accounts: this.accountsOf(state),
          network: this.findNetwork(state, state.selectedChainId),
          networks,
          connectedOrigins: new Set(state.connectedSites.map((s) => s.origin)),
          now: Date.now(),
        }),
      );
    };

    return {
      demoPassword: DEMO_PASSWORD,
      demoWords: DEMO_WORDS,
      enqueueRequest: enqueue,
      enqueueBatch: async (kinds) => {
        for (const kind of kinds) await enqueue(kind);
      },
      clearRequests: async () => {
        this.pending.length = 0;
      },
      setLatency: async (ms) => {
        this.latencyMs = Math.max(0, ms);
      },
      setFailLoads: async (on) => {
        this.failLoads = on;
      },
      setFailNextSend: async (on) => {
        this.failNextSend = on;
      },
      resetState: async (preset) => {
        const settings = (await this.load()).settings;
        this.pending.length = 0;
        this.drafts.clear();
        this.locked = true;
        await this.save({ ...initialState(preset === 'freshWallet'), settings });
      },
      getDevState: async (): Promise<MockDevState> => ({
        latencyMs: this.latencyMs,
        failLoads: this.failLoads,
        failNextSend: this.failNextSend,
        pendingCount: this.pending.length,
      }),
    };
  }
}
