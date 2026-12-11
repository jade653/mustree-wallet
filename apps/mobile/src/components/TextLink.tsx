import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '../theme';
import { AppText } from './AppText';

/** Plain text button ("이미 지갑이 있어요", "비밀번호를 잊었어요", "토큰 추가"). */
export function TextLink({
  label,
  onPress,
  underline,
  color = colors.textSecondary,
  size = 16,
  minHeight = 44,
  style,
}: {
  label: string;
  onPress: () => void;
  underline?: boolean;
  color?: string;
  size?: number;
  minHeight?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={({ pressed }) => [styles.base, { minHeight }, pressed && styles.pressed, style]}>
      <AppText weight={500} color={color} style={[{ fontSize: size }, underline && styles.underline]}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  underline: { textDecorationLine: 'underline' },
});
