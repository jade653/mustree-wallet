import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { useWalletData } from './WalletData';
import { useWallet } from './WalletProvider';

const CHECK_MS = 15_000;

/**
 * Locks after the auto-lock minutes from settings with no touches, counting time in the
 * background too. The wallet client does not enforce this itself, so the app must.
 * Returns a callback to call on any touch. In a browser, mouse clicks and key presses count
 * too: a desktop browser sends no touch events.
 */
export function useAutoLock(): () => void {
  const { client, status, refreshStatus } = useWallet();
  const { settings } = useWalletData();
  const lastActive = useRef(Date.now());
  const unlocked = Boolean(status?.hasWallet && !status.locked);
  const minutes = settings?.autoLockMinutes ?? 15;

  const lockIfIdle = useCallback(async () => {
    if (!unlocked) return;
    if (Date.now() - lastActive.current >= minutes * 60_000) {
      await client.lock();
      await refreshStatus();
    }
  }, [unlocked, minutes, client, refreshStatus]);

  useEffect(() => {
    lastActive.current = Date.now();
  }, [unlocked]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const mark = () => {
      lastActive.current = Date.now();
    };
    window.addEventListener('pointerdown', mark, true);
    window.addEventListener('keydown', mark, true);
    return () => {
      window.removeEventListener('pointerdown', mark, true);
      window.removeEventListener('keydown', mark, true);
    };
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    const timer = setInterval(() => void lockIfIdle(), CHECK_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void lockIfIdle();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [unlocked, lockIfIdle]);

  return useCallback(() => {
    lastActive.current = Date.now();
  }, []);
}
