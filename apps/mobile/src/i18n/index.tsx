import { errorCodeOf, type Language, type WalletClient } from '@mustree/wallet-core';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { STRINGS, WEB_STRINGS, type StringKey } from './strings';

export type { StringKey } from './strings';
type Vars = Record<string, string | number>;
export type Translate = (key: StringKey, vars?: Vars) => string;

interface I18nValue {
  language: Language;
  setLanguage: (language: Language) => Promise<void>;
  t: Translate;
}

const deviceLanguage = (): Language => (getLocales()[0]?.languageCode === 'ko' ? 'ko' : 'en');

/** In a browser, "this phone" wording is replaced by "this browser" (see WEB_STRINGS). */
const platformStrings = Platform.OS === 'web' ? WEB_STRINGS : null;

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ client, children }: { client: WalletClient; children: ReactNode }) {
  const [language, setLang] = useState<Language>(deviceLanguage);

  useEffect(() => {
    client
      .getSettings()
      .then((s) => setLang(s.language))
      .catch(() => {});
  }, [client]);

  const setLanguage = useCallback(
    async (next: Language) => {
      const saved = await client.updateSettings({ language: next });
      setLang(saved.language);
    },
    [client],
  );

  const t = useCallback<Translate>(
    (key, vars) => {
      let text: string = platformStrings?.[language][key] ?? STRINGS[language][key] ?? STRINGS.ko[key];
      if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
      return text;
    },
    [language],
  );

  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

export const useT = (): Translate => useI18n().t;

/** Wallet errors arrive as codes; this picks the localized message. */
export function useErrorText(): (error: unknown) => string {
  const t = useT();
  return useCallback((error: unknown) => t(`error.${errorCodeOf(error)}` as StringKey), [t]);
}
