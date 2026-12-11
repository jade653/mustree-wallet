import type { Account, AccountDiscovery, Network, Settings } from '@mustree/wallet-core';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useWallet } from './WalletProvider';

interface WalletDataValue {
  accounts: Account[];
  account: Account | null;
  networks: Network[];
  network: Network | null;
  settings: Settings | null;
  /** Bumped after anything that changes balances (send, add token, switch). Screens reload on it. */
  version: number;
  reload: () => Promise<void>;
  bump: () => void;
  selectAccount: (id: string) => Promise<void>;
  /** Adds the phrase's next account and selects it. */
  addAccount: () => Promise<Account>;
  /** Adds accounts this phrase already used (after importing it). */
  discoverAccounts: () => Promise<AccountDiscovery>;
  selectNetwork: (chainId: number) => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
}

const WalletDataContext = createContext<WalletDataValue | null>(null);

/** Selected account, network and settings, loaded once the wallet is unlocked. */
export function WalletDataProvider({ children }: { children: ReactNode }) {
  const { client, status } = useWallet();
  const unlocked = Boolean(status?.hasWallet && !status.locked);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [account, setAccount] = useState<Account | null>(null);
  const [networks, setNetworks] = useState<Network[]>([]);
  const [network, setNetwork] = useState<Network | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [version, setVersion] = useState(0);

  const reload = useCallback(async () => {
    const [a, n, s] = await Promise.all([client.getAccounts(), client.getNetworks(), client.getSettings()]);
    setAccounts(a.accounts);
    setAccount(a.selected);
    setNetworks(n.networks);
    setNetwork(n.selected);
    setSettings(s);
  }, [client]);

  useEffect(() => {
    if (unlocked) {
      reload().catch(() => {});
    } else {
      setAccount(null);
      setNetwork(null);
    }
  }, [unlocked, reload]);

  // Settings (auto-lock) are readable while locked too.
  useEffect(() => {
    client.getSettings().then(setSettings).catch(() => {});
  }, [client]);

  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const selectAccount = useCallback(
    async (id: string) => {
      await client.selectAccount(id);
      await reload();
      bump();
    },
    [client, reload, bump],
  );

  const addAccount = useCallback(async () => {
    const added = await client.addAccount();
    await reload();
    bump();
    return added;
  }, [client, reload, bump]);

  const discoverAccounts = useCallback(async () => {
    const result = await client.discoverAccounts();
    if (result.added.length > 0) await reload();
    return result;
  }, [client, reload]);

  const selectNetwork = useCallback(
    async (chainId: number) => {
      await client.selectNetwork(chainId);
      await reload();
      bump();
    },
    [client, reload, bump],
  );

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      setSettings(await client.updateSettings(patch));
    },
    [client],
  );

  const value = useMemo(
    () => ({ accounts, account, networks, network, settings, version, reload, bump, selectAccount, addAccount, discoverAccounts, selectNetwork, updateSettings }),
    [accounts, account, networks, network, settings, version, reload, bump, selectAccount, addAccount, discoverAccounts, selectNetwork, updateSettings],
  );
  return <WalletDataContext.Provider value={value}>{children}</WalletDataContext.Provider>;
}

export function useWalletData(): WalletDataValue {
  const ctx = useContext(WalletDataContext);
  if (!ctx) throw new Error('useWalletData must be used inside WalletDataProvider');
  return ctx;
}
