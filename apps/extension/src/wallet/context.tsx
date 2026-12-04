import { createContext, useContext, type ReactNode } from 'react';
import type { WalletClient } from '@mustree/wallet-core';
import type { MockDevControls } from '@mustree/wallet-core/mock';

interface WalletContextValue {
  client: WalletClient;
  /** Present only when the client is the mock. The /dev screen uses it. */
  dev: MockDevControls | null;
}

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({
  client,
  dev,
  children,
}: WalletContextValue & { children: ReactNode }) {
  return <WalletContext.Provider value={{ client, dev }}>{children}</WalletContext.Provider>;
}

function useWalletContext(): WalletContextValue {
  const value = useContext(WalletContext);
  if (!value) throw new Error('WalletProvider is missing');
  return value;
}

export function useWalletClient(): WalletClient {
  return useWalletContext().client;
}

export function useDevControls(): MockDevControls | null {
  return useWalletContext().dev;
}
