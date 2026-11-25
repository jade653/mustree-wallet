import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

/**
 * Placeholder background service worker.
 * Today it only opens onboarding on first install. In the next step it becomes the
 * wallet core (vault, signing, RPC, dApp provider) that the UI talks to through a
 * message-based WalletClient.
 */
export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') {
      void browser.tabs.create({ url: browser.runtime.getURL('/onboarding.html') });
    }
  });
});
