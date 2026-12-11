import { useEffect, useRef, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius } from '../theme';
import { AppText } from './AppText';
import { CheckIcon } from './icons';

export interface SheetOption<K extends string | number> {
  key: K;
  label: string;
  sub?: string;
  left?: ReactNode;
}

interface PickerSheetProps<K extends string | number> {
  visible: boolean;
  title: string;
  options: SheetOption<K>[];
  selected: K | null;
  onSelect: (key: K) => void;
  onClose: () => void;
  /** Shown under the options, e.g. "계정 추가". */
  footer?: ReactNode;
}

/**
 * Bottom sheet for picking one option (network, account, token, auto-lock, language).
 * Figma has no picker frames; rows reuse the 12-word check screen's option style.
 */
export function PickerSheet<K extends string | number>({ visible, title, options, selected, onSelect, onClose, footer }: PickerSheetProps<K>) {
  const insets = useSafeAreaInsets();
  const list = useRef<ScrollViewInstance>(null);
  // When an option is added while open ("계정 추가"), bring the new last row into view.
  const count = useRef(options.length);
  useEffect(() => {
    if (visible && options.length > count.current) list.current?.scrollToEnd({ animated: true });
    count.current = options.length;
  }, [visible, options.length]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={title} />
      <View style={[styles.sheet, { paddingBottom: Math.max(24, insets.bottom + 12) }]}>
        <View style={styles.grabber} />
        <AppText variant="section" style={styles.title} accessibilityRole="header">
          {title}
        </AppText>
        <ScrollView ref={list} style={styles.list} contentContainerStyle={styles.listContent}>
          {options.map((o) => {
            const isSelected = o.key === selected;
            return (
              <Pressable
                key={String(o.key)}
                onPress={() => onSelect(o.key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [styles.option, isSelected && styles.optionSelected, pressed && styles.pressed]}
              >
                {o.left}
                <View style={styles.optionText}>
                  <AppText variant="option" weight={600}>
                    {o.label}
                  </AppText>
                  {o.sub ? (
                    <AppText variant="small" color={colors.textSecondary}>
                      {o.sub}
                    </AppText>
                  ) : null}
                </View>
                {isSelected ? <CheckIcon /> : null}
              </Pressable>
            );
          })}
          {footer}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '80%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingHorizontal: 20,
  },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 16 },
  title: { marginBottom: 16, paddingHorizontal: 4 },
  list: { flexGrow: 0 },
  listContent: { gap: 10 },
  option: {
    minHeight: 60,
    paddingHorizontal: 20,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radius.button,
    backgroundColor: colors.surface,
  },
  optionSelected: { backgroundColor: colors.surfaceSelected, borderWidth: 2, borderColor: colors.primary, paddingHorizontal: 18 },
  optionText: { flex: 1, gap: 2 },
  pressed: { opacity: 0.85 },
  action: {
    minHeight: 56,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.border,
  },
});

/** A plain action row for a sheet's footer ("+ 계정 추가"). */
export function SheetAction({
  label,
  icon,
  onPress,
  busy = false,
}: {
  label: string;
  icon?: ReactNode;
  onPress: () => void;
  /** Ignores presses while the last one is still running. */
  busy?: boolean;
}) {
  return (
    <Pressable
      onPress={busy ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      style={({ pressed }) => [styles.action, (pressed || busy) && styles.pressed]}
    >
      {icon}
      <AppText variant="option" weight={600} color={colors.primarySoft}>
        {label}
      </AppText>
    </Pressable>
  );
}
