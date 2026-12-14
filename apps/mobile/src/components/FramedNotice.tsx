import { getLocales } from 'expo-localization';
import { Platform, Pressable, Text, View } from 'react-native';

import { STRINGS } from '../i18n/strings';
import { colors } from '../theme';

/**
 * Web only: true when another page has put the wallet inside a frame. That page could lay its
 * own buttons over ours and trick clicks (clickjacking). Static hosts such as GitHub Pages
 * cannot send the X-Frame-Options / CSP frame-ancestors headers that normally stop this, so
 * the app refuses to run instead. A sandboxed frame without scripts shows nothing at all,
 * because the app needs scripts to draw anything.
 */
export const isFramed = Platform.OS === 'web' && typeof window !== 'undefined' && window.top !== window.self;

/** Shown instead of the whole app when `isFramed`: no wallet screen is drawn and nothing is read from storage. */
export function FramedNotice() {
  const s = STRINGS[getLocales()[0]?.languageCode === 'ko' ? 'ko' : 'en'];
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.bg }}>
      <Text style={{ color: colors.text, fontSize: 16, textAlign: 'center', marginBottom: 16 }}>{s['framed.message']}</Text>
      <Pressable accessibilityRole="link" onPress={() => window.open(window.location.href, '_blank', 'noopener')}>
        <Text style={{ color: colors.primarySoft, fontSize: 15 }}>{s['framed.open']}</Text>
      </Pressable>
    </View>
  );
}
