import type { Network } from '../types';

/**
 * Built-in networks: the company chain (default), Sepolia and the local dev chain.
 * Real funds should wait until key storage and the whole background have been reviewed.
 */

/** Mustree company chain. Its node allows browser (CORS) requests and supports EIP-1559 fees. */
export const MUSTREE: Network = {
  chainId: 7601,
  name: 'Mustree',
  nativeSymbol: 'MST',
  rpcUrl: 'https://block.mustree.kr',
  explorerUrl: null,
  isTestnet: false,
  isCustom: false,
};

export const SEPOLIA: Network = {
  chainId: 11155111,
  name: 'Sepolia',
  nativeSymbol: 'SepoliaETH',
  rpcUrl: 'https://ethereum-sepolia-rpc.publicnode.com',
  explorerUrl: 'https://sepolia.etherscan.io',
  isTestnet: true,
  isCustom: false,
};

/** `npm run devchain` in wallet-core starts this chain. */
export const LOCAL_CHAIN: Network = {
  chainId: 31337,
  name: 'Local chain (8545)',
  nativeSymbol: 'ETH',
  rpcUrl: 'http://127.0.0.1:8545',
  explorerUrl: null,
  isTestnet: true,
  isCustom: false,
};

export const BUILTIN_NETWORKS: readonly Network[] = [MUSTREE, SEPOLIA, LOCAL_CHAIN];
export const DEFAULT_CHAIN_ID = MUSTREE.chainId;

/**
 * Networks `discoverAccounts` checks for history. Public networks only: the local chain is
 * different on every computer, so its history says nothing about the phrase.
 */
export const DISCOVERY_CHAIN_IDS: readonly number[] = [MUSTREE.chainId, SEPOLIA.chainId];

export interface KnownToken {
  symbol: string;
  name: string;
  contract: `0x${string}`;
}

/** ERC-20 tokens shown on each network. Balances are read from the chain. */
export const KNOWN_TOKENS: Record<number, readonly KnownToken[]> = {
  [MUSTREE.chainId]: [
    // Wrapped MST. On-chain symbol and name are both "wMST", 0 decimals.
    { symbol: 'wMST', name: 'Wrapped MST', contract: '0x2AFfEB7a958851645092CCe8dE9d2dbC88F2ADf1' },
    // 18 decimals.
    { symbol: 'FT', name: 'Foundation Talent', contract: '0xcbcf6eFF5fe23f5F658316568C765B830dF6f327' },
  ],
  // Circle's test USDC (faucet.circle.com).
  [SEPOLIA.chainId]: [
    { symbol: 'USDC', name: 'USD Coin (test)', contract: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238' },
  ],
  // The first contract hardhat's account #0 deploys always lands here; devchain deploys TST first.
  [LOCAL_CHAIN.chainId]: [
    { symbol: 'TST', name: 'Test Token', contract: '0x5FbDB2315678afecb367f032d93F642f64180aa3' },
  ],
};

/**
 * Indexers (packages/indexer) by chain id, as https base URLs. They list the native coin an
 * address received: a plain coin transfer leaves no log the RPC node could be asked for. On a
 * chain without one, activity shows sends and received tokens only.
 * Mustree's goes here once it is deployed.
 */
export const KNOWN_INDEXERS: Record<number, string> = {};
