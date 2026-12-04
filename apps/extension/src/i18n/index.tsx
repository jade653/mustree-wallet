import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useWalletClient } from '@/wallet/context';
import type { Language } from '@mustree/wallet-core';
import { en } from './en';
import { ko, type Messages } from './ko';

export type { Messages };

const DICTIONARIES: Record<Language, Messages> = { ko, en };

interface I18nValue {
  lang: Language;
  m: Messages;
  setLanguage(lang: Language): Promise<void>;
}

const I18nContext = createContext<I18nValue | null>(null);

/**
 * Language lives in wallet settings (WalletClient), so popup and onboarding agree.
 * Renders nothing until the saved language is known, to avoid a flash of the wrong language.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const client = useWalletClient();
  const [lang, setLang] = useState<Language | null>(null);

  useEffect(() => {
    let cancelled = false;
    client.getSettings().then(
      (s) => !cancelled && setLang(s.language),
      () => !cancelled && setLang('en'),
    );
    return () => {
      cancelled = true;
    };
  }, [client]);

  useEffect(() => {
    if (lang) document.documentElement.lang = lang;
  }, [lang]);

  const setLanguage = useCallback(
    async (next: Language) => {
      const saved = await client.updateSettings({ language: next });
      setLang(saved.language);
    },
    [client],
  );

  const value = useMemo<I18nValue | null>(
    () => (lang ? { lang, m: DICTIONARIES[lang], setLanguage } : null),
    [lang, setLanguage],
  );

  if (!value) return null;
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('I18nProvider is missing');
  return value;
}
