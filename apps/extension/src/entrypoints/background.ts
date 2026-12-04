import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { answerWalletRequest, isWalletRequest, type Store } from '@mustree/wallet-core';
import { WalletService } from '@mustree/wallet-core/service';

/**
 * Background service worker: the wallet itself. The UI pages ask it for everything
 * through runtime messages (packages/wallet-core/src/messages.ts); only this worker talks to RPC nodes.
 */

type StorageArea = typeof browser.storage.local;

function storeFor(area: StorageArea): Store {
  return {
    async get<T>(key: string) {
      return (await area.get(key))[key] as T | undefined;
    },
    async set<T>(key: string, value: T) {
      await area.set({ [key]: value });
    },
  };
}

export default defineBackground(() => {
  const wallet = new WalletService({
    local: storeFor(browser.storage.local),
    // Kept in memory by the browser, never written to disk.
    session: storeFor(browser.storage.session),
    defaultLanguage: navigator.language.toLowerCase().startsWith('ko') ? 'ko' : 'en',
  });

  const ownPages = browser.runtime.getURL('/');

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    // Only this extension's own pages. There are no content scripts and no
    // externally_connectable, so websites cannot reach this listener at all.
    if (sender.id !== browser.runtime.id || !sender.url?.startsWith(ownPages)) return false;
    if (!isWalletRequest(message)) return false;
    void answerWalletRequest(wallet, message).then(sendResponse);
    return true; // answer comes asynchronously
  });

  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') {
      void browser.tabs.create({ url: browser.runtime.getURL('/onboarding.html') });
    }
  });
});
