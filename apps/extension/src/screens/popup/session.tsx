import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { LoadingState } from '@/components/states';
import { Redirect, useRouter } from '@/router';
import { useWalletClient } from '@/wallet/context';
import type { WalletStatus } from '@mustree/wallet-core';

interface SessionValue {
  status: WalletStatus;
  refresh(): Promise<WalletStatus>;
}

const SessionContext = createContext<SessionValue | null>(null);

/** Keeps the wallet's lock status for route guards. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const client = useWalletClient();
  const [status, setStatus] = useState<WalletStatus | null>(null);

  const refresh = useCallback(async () => {
    const next = await client.getStatus();
    setStatus(next);
    return next;
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(() => (status ? { status, refresh } : null), [status, refresh]);
  if (!value) return <LoadingState />;
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('SessionProvider is missing');
  return value;
}

/** Sends the user to welcome / unlock first, then back to where they were going. */
export function RequireUnlocked({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const { path } = useRouter();
  if (!status.hasWallet) return <Redirect to="/welcome" />;
  if (status.locked) return <Redirect to={`/unlock?next=${encodeURIComponent(path)}`} />;
  return <>{children}</>;
}
