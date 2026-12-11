import { StyleSheet, View } from 'react-native';

import { colors, radius } from '../theme';
import { AppText } from './AppText';

/** The 12 words in two columns (1–6 left, 7–12 right), as on the Figma backup screen. */
export function WordCard({ words }: { words: string[] }) {
  const half = Math.ceil(words.length / 2);
  const columns = [words.slice(0, half), words.slice(half)];
  return (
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
  card: { flexDirection: 'row', gap: 16, padding: 22, borderRadius: radius.card, backgroundColor: colors.surface },
  column: { flex: 1, gap: 14 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  num: { width: 18 },
  bullets: { gap: 6, paddingLeft: 4 },
  bulletRow: { flexDirection: 'row' },
  dot: { width: 14, lineHeight: 21.7 },
  bulletText: { flex: 1, lineHeight: 21.7 },
});
