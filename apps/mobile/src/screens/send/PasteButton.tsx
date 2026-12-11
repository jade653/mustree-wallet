import * as Clipboard from 'expo-clipboard';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '../../components/AppText';
import { useT } from '../../i18n';
import { colors } from '../../theme';

/** Small "붙여넣기" button inside address fields (Figma token address field). */
export function PasteButton({ onPaste }: { onPaste: (text: string) => void }) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.paste')}
      onPress={async () => {
        const text = (await Clipboard.getStringAsync()).trim();
        if (text) onPaste(text);
      }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <AppText variant="small" weight={600}>
        {t('common.paste')}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexShrink: 0, height: 36, paddingHorizontal: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  pressed: { opacity: 0.8 },
});
