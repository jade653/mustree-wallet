import { forwardRef, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { colors, fontFamily, type } from '../theme';
import { AppText } from './AppText';

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  /** Shown under the line: green when ok, red when not. */
  message?: { text: string; tone: 'ok' | 'error' } | null;
  right?: ReactNode;
  /** Address-style input: semibold value (Figma token address field). */
  strong?: boolean;
}

/** Underlined input from the password / token address screens: 14px label, 22px value, 2px line. */
export const TextField = forwardRef<TextInputInstance, TextFieldProps>(function TextField(
  { label, message, right, strong, onFocus, onBlur, ...input },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const lineColor = message?.tone === 'error' ? colors.danger : focused ? colors.primary : colors.border;
  return (
    <View style={styles.wrap}>
      <AppText variant="label" color={focused ? colors.primarySoft : colors.textSecondary}>
        {label}
      </AppText>
      <View style={[styles.row, { borderBottomColor: lineColor }]}>
        <TextInput
          ref={ref}
          {...input}
          accessibilityLabel={label}
          placeholderTextColor={colors.placeholder}
          selectionColor={colors.primary}
          cursorColor={colors.primary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            { fontFamily: fontFamily[strong ? 600 : 400] },
          ]}
        />
        {right}
      </View>
      {message ? (
        <AppText variant="label" weight={400} color={message.tone === 'ok' ? colors.success : colors.danger}>
          {message.text}
        </AppText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 2,
  },
  input: {
    flex: 1,
    // Long values (addresses) must not push the paste button out of the row.
    minWidth: 0,
    minHeight: 30,
    padding: 0,
    color: colors.text,
    fontSize: type.input.fontSize,
    letterSpacing: type.input.letterSpacing,
    // Web preview only: the underline already shows focus, so drop the browser outline.
    outlineWidth: 0,
    outlineStyle: 'solid',
  },
});
