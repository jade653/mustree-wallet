import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, space } from '../theme';
import { AppText } from './AppText';

type Variant = 'primary' | 'secondary' | 'danger';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Share the row with other buttons (default). false = natural width, for stacked footers. */
  fill?: boolean;
}

const BG: Record<Variant, string> = {
  primary: colors.primary,
  secondary: colors.surfaceRaised,
  danger: colors.dangerButton,
};

/** 56px tall, radius 16. Disabled = 40% opacity (Figma "다음" on the import screen). */
export function Button({ label, onPress, variant = 'primary', disabled, loading, style, fill = true }: ButtonProps) {
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        fill && styles.fill,
        { backgroundColor: BG[variant], opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : (
        <AppText variant="button" color={variant === 'secondary' ? colors.text : colors.onPrimary}>
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  base: {
    height: space.buttonHeight,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
