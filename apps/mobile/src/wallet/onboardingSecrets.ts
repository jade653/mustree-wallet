import type { NewWalletDraft } from '@mustree/wallet-core';

/**
 * Secrets held while an onboarding flow is open: the new password, the draft's words, or the
 * words typed for an import. Kept in memory only, never in navigation params (which can be
 * persisted or shown in dev tools), storage or logs. Cleared as soon as the flow ends.
 */
let password: string | null = null;
let draft: NewWalletDraft | null = null;
let importWords: string[] | null = null;

export const onboardingSecrets = {
  setPassword(value: string) {
    password = value;
  },
  takePassword(): string | null {
    const value = password;
    password = null;
    return value;
  },
  setDraft(value: NewWalletDraft) {
    draft = value;
  },
  getDraft(): NewWalletDraft | null {
    return draft;
  },
  setImportWords(words: string[]) {
    importWords = words;
  },
  getImportWords(): string[] | null {
    return importWords;
  },
  clear() {
    password = null;
    draft = null;
    importWords = null;
  },
};
