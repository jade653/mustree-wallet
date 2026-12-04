/**
 * Fixed fake data for the UI shell.
 *
 * - Addresses are random hex strings, not derived from any key.
 * - Every URL uses reserved names (RFC 2606/6761: *.example, example.com/org/net)
 *   so nothing here can point at a real server. Nothing is ever fetched anyway.
 */
import type { Account, ActivityItem, ConnectedSite, Network, Settings, TokenRef } from '../types';

/** Unlock password accepted by the mock. Shown on the unlock screen as a demo hint. */
export const DEMO_PASSWORD = 'demo1234';

/**
 * FAKE recovery phrase shown in the demo. It contains words that are not in the
 * BIP-39 word list ("demo", "phrase"...), so no real wallet can import it.
 */
export const DEMO_WORDS: readonly string[] = [
  'demo',
  'sample',
  'phrase',
  'only',
  'never',
  'store',
  'real',
  'funds',
  'with',
  'these',
  'fake',
  'words',
];

/** Extra words used as wrong choices in the backup check. */
export const DECOY_WORDS: readonly string[] = [
  'river',
  'lamp',
  'orbit',
  'candle',
  'maple',
  'violet',
  'harbor',
  'pixel',
  'tunnel',
];

export const DEFAULT_ACCOUNT: Account = {
  id: 'acc-1',
  index: 1,
  label: null,
  address: '0xacf22206c7d0750bea5d78e1f6f7010f33c487a0',
};

export const ACCOUNTS: Account[] = [
  DEFAULT_ACCOUNT,
  { id: 'acc-2', index: 2, label: null, address: '0xae83767d3b5434abb1be3ba3e4fcb1ad0b3d0ba0' },
  { id: 'acc-3', index: 3, label: null, address: '0x818c80f3d0dd8d97d89068c937f5e9977f17673c' },
];

export const DEFAULT_NETWORK: Network = {
  chainId: 1,
  name: 'Ethereum',
  nativeSymbol: 'ETH',
  rpcUrl: 'https://ethereum.rpc.example',
  explorerUrl: 'https://ethereum.explorer.example',
  isTestnet: false,
  isCustom: false,
};

export const ARBITRUM: Network = {
  chainId: 42161,
  name: 'Arbitrum One',
  nativeSymbol: 'ETH',
  rpcUrl: 'https://arbitrum.rpc.example',
  explorerUrl: 'https://arbitrum.explorer.example',
  isTestnet: false,
  isCustom: false,
};

export const BUILTIN_NETWORKS: Network[] = [
  DEFAULT_NETWORK,
  ARBITRUM,
  {
    chainId: 8453,
    name: 'Base',
    nativeSymbol: 'ETH',
    rpcUrl: 'https://base.rpc.example',
    explorerUrl: 'https://base.explorer.example',
    isTestnet: false,
    isCustom: false,
  },
  {
    chainId: 11155111,
    name: 'Sepolia',
    nativeSymbol: 'SepoliaETH',
    rpcUrl: 'https://sepolia.rpc.example',
    explorerUrl: null,
    isTestnet: true,
    isCustom: false,
  },
];

export const TOKENS = {
  USDC: { symbol: 'USDC', name: 'USD Coin', contract: '0x186071a55ad4d64b8a60ab7e49c53ba5c92fe000' },
  DAI: { symbol: 'DAI', name: 'Dai Stablecoin', contract: '0xdcbaf8b550b7617a1e93c20a45d79d68aee82689' },
  WBTC: { symbol: 'WBTC', name: 'Wrapped BTC', contract: '0x7a7e06f4610f9f37a8e4cb6cb57141faba63f1b2' },
} satisfies Record<string, TokenRef>;

/** USD prices for fake fiat values. */
export const ETH_PRICE = 3200;
const PRICES: Record<string, number> = { ETH: ETH_PRICE, USDC: 1, DAI: 1, WBTC: 95000 };

export function priceOf(symbol: string): number | null {
  return PRICES[symbol] ?? null;
}

interface HoldingSeed {
  token: TokenRef | 'native';
  balance: number;
}

/** Balances per chain. Accounts get a multiplier so switching accounts visibly changes numbers. */
export const HOLDINGS: Record<number, HoldingSeed[]> = {
  1: [
    { token: 'native', balance: 1.2841 },
    { token: TOKENS.USDC, balance: 1250 },
    { token: TOKENS.DAI, balance: 340.5 },
    { token: TOKENS.WBTC, balance: 0.0123 },
  ],
  42161: [
    { token: 'native', balance: 0.42 },
    { token: TOKENS.USDC, balance: 85.2 },
  ],
  8453: [{ token: 'native', balance: 0.05 }],
  // Sepolia and custom networks: nothing -> empty states.
};

/** acc-3 is an empty account to show empty states on any network. */
export const ACCOUNT_MULTIPLIER: Record<string, number> = { 'acc-1': 1, 'acc-2': 0.25, 'acc-3': 0 };

export const ADDRESSES = {
  swapRouter: '0x10ec4b38d1ed8288113ffbf0a40f9c43c143ba87',
  unknownSpender: '0xddb0ae664100d9e5bfb0718c116605a7a362ee8d',
  nftOperator: '0xc9a2e2060dd49b41b178af29da85cbc4c61f60c2',
  permitSpender: '0x723a03a540a9937920a8f7627dec5bec4baca626',
  unknownContract: '0x1a916cab30e56a6edf1835ce26001f176f253b53',
  payee: '0x0f06a68f5a405cc6e148130baf9a17b8f551c19f',
  friend: '0xacf22206c7d0750bea5d78e1f6f7010f33c48700',
  nftCollection: '0x5c3e1f0b7a2d9e4c8b6a1f0e3d2c1b0a9f8e7d6c',
} as const;

export const SWAP_ROUTER_LABEL = 'Example Swap Router';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function activityFor(chainId: number, now: number): ActivityItem[] {
  if (chainId === 1) {
    return [
      {
        id: 'act-1',
        kind: 'send',
        status: 'pending',
        timestamp: now - 2 * MINUTE,
        amount: '0.05',
        symbol: 'ETH',
        counterparty: ADDRESSES.friend,
        hash: null,
      },
      {
        id: 'act-2',
        kind: 'receive',
        status: 'confirmed',
        timestamp: now - 3 * HOUR,
        amount: '500',
        symbol: 'USDC',
        counterparty: ADDRESSES.payee,
        hash: null,
      },
      {
        id: 'act-3',
        kind: 'approve',
        status: 'confirmed',
        timestamp: now - 1 * DAY,
        amount: '100',
        symbol: 'USDC',
        counterparty: ADDRESSES.swapRouter,
        hash: null,
      },
      {
        id: 'act-4',
        kind: 'contractCall',
        status: 'confirmed',
        timestamp: now - 3 * DAY,
        amount: null,
        symbol: null,
        counterparty: ADDRESSES.swapRouter,
        hash: null,
      },
      {
        id: 'act-5',
        kind: 'send',
        status: 'failed',
        timestamp: now - 9 * DAY,
        amount: '25',
        symbol: 'DAI',
        counterparty: ADDRESSES.friend,
        hash: null,
      },
    ];
  }
  if (chainId === 42161) {
    return [
      {
        id: 'act-11',
        kind: 'receive',
        status: 'confirmed',
        timestamp: now - 5 * DAY,
        amount: '0.42',
        symbol: 'ETH',
        counterparty: ADDRESSES.payee,
        hash: null,
      },
    ];
  }
  return [];
}

/** Addresses the demo accounts have interacted with before. */
export const KNOWN_COUNTERPARTIES = new Set<string>([
  ADDRESSES.swapRouter,
  ADDRESSES.payee,
  ADDRESSES.friend,
]);

export function defaultConnectedSites(now: number): ConnectedSite[] {
  return [
    { origin: 'https://swap.example.com', accountIds: ['acc-1'], connectedAt: now - 10 * DAY },
    { origin: 'https://nft-market.example.net', accountIds: ['acc-1'], connectedAt: now - 4 * DAY },
    { origin: 'https://pay.example.com', accountIds: ['acc-1', 'acc-2'], connectedAt: now - 1 * DAY },
    { origin: 'https://airdrop-claim.example.net', accountIds: ['acc-1'], connectedAt: now - HOUR },
    { origin: 'https://mint.example.org', accountIds: ['acc-1'], connectedAt: now - 2 * HOUR },
  ];
}

export function defaultSettings(): Settings {
  const lang = typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : 'en';
  return { language: lang.startsWith('ko') ? 'ko' : 'en', autoLockMinutes: 15 };
}
