import type { TxStatus } from '@mustree/wallet-core';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useWallet } from './WalletProvider';

export interface RecentSend {
  txId: string;
  hash: string;
  amount: string;
  symbol: string;
  to: string;
  chainId: number;
  /** null until the first status check. */
  status: TxStatus | null;
}

interface RecentSendsValue {
  sends: RecentSend[];
  add: (send: Omit<RecentSend, 'status'>) => void;
  get: (txId: string) => RecentSend | undefined;
}

const RecentSendsContext = createContext<RecentSendsValue | null>(null);
const POLL_MS = 1500;

/**
 * Sends made in this app session, polled until they leave "pending". Feeds the home
 * "보내는 중" card and the result screen. Kept in memory; the wallet keeps the real history.
 */
export function RecentSendsProvider({ children, onSettled }: { children: ReactNode; onSettled?: () => void }) {
  const { client, status } = useWallet();
  const [sends, setSends] = useState<RecentSend[]>([]);
  const sendsRef = useRef(sends);
  sendsRef.current = sends;

  const add = useCallback((send: Omit<RecentSend, 'status'>) => {
    setSends((list) => [{ ...send, status: null }, ...list.filter((s) => s.txId !== send.txId)]);
  }, []);

  const get = useCallback((txId: string) => sends.find((s) => s.txId === txId), [sends]);

  const hasOpen = sends.some((s) => !s.status || s.status.state === 'pending');
  useEffect(() => {
    if (!hasOpen) return;
    const timer = setInterval(async () => {
      const open = sendsRef.current.filter((s) => !s.status || s.status.state === 'pending');
      const results = await Promise.all(
        open.map((s) =>
          client
            .getTransactionStatus(s.txId)
            .then((st) => [s.txId, st] as const)
            .catch(() => null),
        ),
      );
      let settled = false;
      setSends((list) =>
        list.map((s) => {
          const hit = results.find((r) => r?.[0] === s.txId);
          if (!hit) return s;
          if (hit[1].state !== 'pending') settled = true;
          return { ...s, status: hit[1] };
        }),
      );
      if (settled) onSettled?.();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [hasOpen, client, onSettled]);

  // A reset wallet has no sends.
  useEffect(() => {
    if (status && !status.hasWallet) setSends([]);
  }, [status]);

  const value = useMemo(() => ({ sends, add, get }), [sends, add, get]);
  return <RecentSendsContext.Provider value={value}>{children}</RecentSendsContext.Provider>;
}

export function useRecentSends(): RecentSendsValue {
  const ctx = useContext(RecentSendsContext);
  if (!ctx) throw new Error('useRecentSends must be used inside RecentSendsProvider');
  return ctx;
}
