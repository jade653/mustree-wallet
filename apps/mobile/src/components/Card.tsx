import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius } from '../theme';
import { AppText } from './AppText';

/** #212129 surface, radius 20. */
export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Label on the left, value on the right (review / result / token cards). */
export function InfoRow({ label, value, valueColor, right }: { label: string; value?: string; valueColor?: string; right?: ReactNode }) {
  return (
    <View style={styles.row}>
      <AppText variant="body" color={colors.textSecondary} style={styles.rowLabel}>
        {label}
      </AppText>
      {right ?? (
        <AppText variant="body" weight={500} color={valueColor ?? colors.text} align="right" style={styles.rowValue}>
          {value}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: 20 },
  pressed: { opacity: 0.85 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 },
  rowLabel: { lineHeight: 24, flexShrink: 0 },
  rowValue: { flexShrink: 1, lineHeight: 24 },
});
