/**
 * The only place in the UI bundle that touches extension APIs (`browser.*`).
 * Screens and components get these through `usePlatform()`; lint forbids
 * `chrome` / `browser` everywhere else in src/.
 */
import { browser } from 'wxt/browser';

export interface KeyValueStore {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface Platform {
  /** Opens the full-tab onboarding page. */
  openOnboarding(): Promise<void>;
  /** Closes the popup window or the current tab. */
  closeCurrentPage(): Promise<void>;
  copyText(text: string): Promise<void>;
  /**
   * Storage for NON-SENSITIVE mock preferences only (language, selected network...).
   * Never put passwords, recovery phrases or anything the user typed here.
   */
  preferenceStore: KeyValueStore;
  /**
   * Sends one message to the background wallet and resolves with its answer.
   * null outside the extension (e.g. a plain dev page), where only the mock can run.
   */
  sendToBackground: ((message: unknown) => Promise<unknown>) | null;
}

const hasExtensionApi = (): boolean => {
  try {
    return typeof browser !== 'undefined' && Boolean(browser.runtime?.id);
  } catch {
    return false;
  }
};

function createMemoryStore(): KeyValueStore {
  const data = new Map<string, unknown>();
  return {
    async get<T>(key: string) {
      return data.get(key) as T | undefined;
    },
    async set<T>(key: string, value: T) {
      data.set(key, structuredClone(value));
    },
    async remove(key: string) {
      data.delete(key);
    },
  };
}

function createExtensionStore(): KeyValueStore {
  return {
    async get<T>(key: string) {
      const result = await browser.storage.local.get(key);
      return result[key] as T | undefined;
    },
    async set<T>(key: string, value: T) {
      await browser.storage.local.set({ [key]: value });
    },
    async remove(key: string) {
      await browser.storage.local.remove(key);
    },
  };
}

export function createPlatform(): Platform {
  const inExtension = hasExtensionApi();
  return {
    async openOnboarding() {
      if (inExtension) {
        await browser.tabs.create({ url: browser.runtime.getURL('/onboarding.html') });
      } else {
        window.open('/onboarding.html', '_blank', 'noopener');
      }
    },
    async closeCurrentPage() {
      window.close();
    },
    async copyText(text: string) {
      await navigator.clipboard.writeText(text);
    },
    preferenceStore: inExtension ? createExtensionStore() : createMemoryStore(),
    sendToBackground: inExtension ? (message) => browser.runtime.sendMessage(message) : null,
  };
}
