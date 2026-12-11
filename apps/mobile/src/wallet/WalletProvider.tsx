import './polyfills';

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Language, Store, WalletClient, WalletStatus } from '@mustree/wallet-core';
import { MockWalletClient } from '@mustree/wallet-core/mock';
import { BUILTIN_NETWORKS, LOCAL_CHAIN, WalletService } from '@mustree/wallet-core/service';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * The one place that decides which wallet the app talks to. Screens only see `WalletClient`.
 *
 * - Real wallet (default): `WalletService`, the same wallet the Chrome extension runs in its
 *   background. Keys are made on this device and kept encrypted with the password.
 * - Demo wallet: `MockWalletClient` (opens with demo1234). Used when EXPO_PUBLIC_WALLET=mock,
 *   or when this runtime has no Web Crypto (`crypto.subtle`), which the real wallet needs to
 *   encrypt the phrase. The web build has the browser's; a development or release build on a
 *   phone gets it from react-native-quick-crypto (see webCrypto.native.ts). Expo Go has neither.
 */
export type WalletKind = 'real' | 'demo';

const hasWebCrypto = typeof (globalThis as { crypto?: { subtle?: unknown } }).crypto?.subtle === 'object';
const kind: WalletKind = process.env.EXPO_PUBLIC_WALLET === 'mock' || !hasWebCrypto ? 'demo' : 'real';

/** Disk store. Each wallet kind gets its own key prefix so their saved state never mixes. */
const PREFIX = kind === 'real' ? 'mustree.wallet.' : 'mustree.mock.';
const local: Store = {
  async get<T>(key: string) {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw == null ? undefined : (JSON.parse(raw) as T);
  },
  async set<T>(key: string, value: T) {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
  },
};

/** Memory only: the unlocked key lives here and is gone when the app process ends. */
const memory = new Map<string, unknown>();
const session: Store = {
  async get<T>(key: string) {
    return memory.get(key) as T | undefined;
  },
  async set<T>(key: string, value: T) {
    memory.set(key, value);
  },
};

function deviceLanguage(): Language {
  return getLocales()[0]?.languageCode === 'ko' ? 'ko' : 'en';
}

/**
 * The local dev chain (127.0.0.1:8545) only exists on the developer's own computer. Deployed
 * builds (`expo export`, release apps) leave it out, so a visitor never sees a network that
 * points at their own machine.
 */
const builtinNetworks = __DEV__ ? BUILTIN_NETWORKS : BUILTIN_NETWORKS.filter((n) => n.chainId !== LOCAL_CHAIN.chainId);

const mock = kind === 'demo' ? new MockWalletClient(local) : null;
const client: WalletClient =
  mock ?? new WalletService({ local, session, defaultLanguage: deviceLanguage(), builtinNetworks });

/** Demo-only hints (unlock password, sample words). null with the real wallet. */
export interface DemoInfo {
  password: string;
  words: readonly string[];
}
const demo: DemoInfo | null = mock ? { password: mock.dev.demoPassword, words: mock.dev.demoWords } : null;

/**
 * "Forgot password": the wallet on this device is replaced by the one the 12 words restore.
 * WalletClient has no call for this (importWallet refuses while a wallet exists, and
 * resetWallet needs the forgotten password), so the app clears the storage it owns, the same
 * as reinstalling the app. If the import fails (for example a mistyped word) the old data is
 * put back, so nothing is lost by a typo. The language setting is carried over.
 */
async function replaceWallet(params: { words: string[]; password: string }): Promise<void> {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
  const saved = (await AsyncStorage.multiGet(keys)).filter((e): e is [string, string] => e[1] != null);
  const settings = await client.getSettings().catch(() => null);
  await AsyncStorage.multiRemove(keys);
  memory.clear();
  try {
    await client.importWallet(params);
  } catch (err) {
    await AsyncStorage.multiSet(saved);
    throw err;
  }
  if (settings) await client.updateSettings({ language: settings.language }).catch(() => undefined);
}

interface WalletContextValue {
  client: WalletClient;
  kind: WalletKind;
  demo: DemoInfo | null;
  /** null while the first status check runs. */
  status: WalletStatus | null;
  /** Re-reads hasWallet/locked after unlock, lock, create, import or reset. */
  refreshStatus: () => Promise<void>;
  replaceWallet: typeof replaceWallet;
}

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<WalletStatus | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      setStatus(await client.getStatus());
    } catch {
      // Keep the last known status; screens show their own errors.
      setStatus((s) => s ?? { hasWallet: false, locked: true });
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const value = useMemo(() => ({ client, kind, demo, status, refreshStatus, replaceWallet }), [status, refreshStatus]);
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used inside WalletProvider');
  return ctx;
}
