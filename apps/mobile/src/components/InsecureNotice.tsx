import { getLocales } from 'expo-localization';
import { Platform, Pressable, Text, View } from 'react-native';

import { STRINGS } from '../i18n/strings';
import { colors } from '../theme';

/**
 * Web only: true when the deployed site was opened without HTTPS (http://wallet.mustree.kr).
 * Such a page can be changed by anyone on the network, and the browser withholds Web Crypto
 * from it, which would silently turn the real wallet into the demo one (see WalletProvider).
 * A visitor could then type a real recovery phrase into a page that is not protected.
 * So the app does not start: it moves to the https address, and shows a notice until then.
 *
 * Not in development: `expo start --web` opened from another device (http://192.168.x.x)
 * is not a secure context either, and there the demo wallet is the intended fallback.
 */
export const isInsecure =
  Platform.OS === 'web' && !__DEV__ && typeof window !== 'undefined' && !window.isSecureContext;

function httpsUrl(): string | null {
  if (window.location.protocol !== 'http:') return null;
  const { host, pathname, search, hash } = window.location;
  return `https://${host}${pathname}${search}${hash}`;
}

if (isInsecure) {
  const url = httpsUrl();
  if (url) window.location.replace(url);
}

/** Shown instead of the whole app when `isInsecure`: no wallet screen is drawn and nothing is read from storage. */
export function InsecureNotice() {
  const s = STRINGS[getLocales()[0]?.languageCode === 'ko' ? 'ko' : 'en'];
  const url = httpsUrl();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.bg }}>
      <Text style={{ color: colors.text, fontSize: 16, textAlign: 'center', marginBottom: 16 }}>{s['insecure.message']}</Text>
      {url ? (
        <Pressable accessibilityRole="link" onPress={() => window.location.replace(url)}>
          <Text style={{ color: colors.primarySoft, fontSize: 15 }}>{s['insecure.open']}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
