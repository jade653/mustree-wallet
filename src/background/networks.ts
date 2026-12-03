import type { Network } from '../wallet/types';

/**
 * Built-in networks: testnets only. Real funds should wait until key storage and the
 * whole background have been reviewed.
 */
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

export const BUILTIN_NETWORKS: readonly Network[] = [SEPOLIA, LOCAL_CHAIN];
export const DEFAULT_CHAIN_ID = SEPOLIA.chainId;

export interface KnownToken {
  symbol: string;
  name: string;
  contract: `0x${string}`;
}

/** ERC-20 tokens shown on each network. Balances are read from the chain. */
export const KNOWN_TOKENS: Record<number, readonly KnownToken[]> = {
  // Circle's test USDC (faucet.circle.com).
  [SEPOLIA.chainId]: [
    { symbol: 'USDC', name: 'USD Coin (test)', contract: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238' },
  ],
  // The first contract hardhat's account #0 deploys always lands here; devchain deploys TST first.
  [LOCAL_CHAIN.chainId]: [
    { symbol: 'TST', name: 'Test Token', contract: '0x5FbDB2315678afecb367f032d93F642f64180aa3' },
  ],
};
