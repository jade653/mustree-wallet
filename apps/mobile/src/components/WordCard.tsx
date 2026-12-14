import * as Clipboard from 'expo-clipboard';
import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '../i18n';
import { colors, radius } from '../theme';
import { AppText } from './AppText';
import { CopyIcon } from './icons';
import { useToast } from './Toast';

/** Copies the words space-separated: what the import screen's paste reads. */
async function copyWords(words: string[]) {
  await Clipboard.setStringAsync(words.join(' '));
}

/** "복사" button above the word card: copies the 12 words for pasting into the import screen. */
export function CopyWordsButton({ words }: { words: string[] }) {
  const t = useT();
  const toast = useToast();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('backup.copy')}
      hitSlop={6}
      onPress={async () => {
        try {
          await copyWords(words);
          toast(t('backup.copied'));
        } catch {
          toast(t('backup.copyFailed'));
        }
      }}
      style={({ pressed }) => [styles.copy, pressed && styles.pressed]}
    >
      <CopyIcon />
      <AppText variant="label" weight={400} color={colors.primarySoft}>
        {t('backup.copy')}
      </AppText>
    </Pressable>
  );
}

/** The 12 words in two columns (1–6 left, 7–12 right), as on the Figma backup screen. */
export function WordCard({ words, copyable }: { words: string[]; copyable?: boolean }) {
  const half = Math.ceil(words.length / 2);
  const columns = [words.slice(0, half), words.slice(half)];
  const card = (
    <View style={styles.card}>
      {columns.map((col, c) => (
        <View key={c} style={styles.column}>
          {col.map((word, i) => {
            const n = c * half + i + 1;
            return (
              <View key={n} style={styles.item}>
                <AppText variant="bodyStrong" weight={500} color={colors.textTertiary} style={styles.num}>
                  {n}
                </AppText>
                <AppText variant="bodyStrong">{word}</AppText>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
  if (!copyable) return card;
  return (
    <View style={styles.withCopy}>
      <CopyWordsButton words={words} />
      {card}
    </View>
  );
}

/** Small gray bullet list under the word card. */
export function Bullets({ items }: { items: string[] }) {
  return (
    <View style={styles.bullets}>
      {items.map((text) => (
        <View key={text} style={styles.bulletRow}>
          <AppText variant="caption" color={colors.textSecondary} style={styles.dot}>
            •
          </AppText>
          <AppText variant="caption" color={colors.textSecondary} style={styles.bulletText}>
            {text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  withCopy: { gap: 8 },
  copy: { alignSelf: 'flex-end', height: 32, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  pressed: { opacity: 0.7 },
  card: { flexDirection: 'row', gap: 16, padding: 22, borderRadius: radius.card, backgroundColor: colors.surface },
  column: { flex: 1, gap: 14 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  num: { width: 18 },
  bullets: { gap: 6, paddingLeft: 4 },
  bulletRow: { flexDirection: 'row' },
  dot: { width: 14, lineHeight: 21.7 },
  bulletText: { flex: 1, lineHeight: 21.7 },
});
