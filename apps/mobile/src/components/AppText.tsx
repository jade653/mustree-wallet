import { Text, type TextProps, type TextStyle } from 'react-native';

import { colors, fontFamily, type, type FontWeight, type TypeVariant } from '../theme';

export interface AppTextProps extends TextProps {
  variant?: TypeVariant;
  color?: string;
  weight?: FontWeight;
  align?: TextStyle['textAlign'];
}

/** Text in Pretendard. Each weight is its own font file, so weight maps to a family. */
export function AppText({ variant = 'body', color = colors.text, weight, align, style, ...rest }: AppTextProps) {
  const t = type[variant];
  const lineHeight = 'lineHeight' in t ? t.lineHeight : undefined;
  return (
    <Text
      {...rest}
      style={[
        {
          color,
          fontFamily: fontFamily[weight ?? t.weight],
          fontSize: t.fontSize,
          lineHeight,
          letterSpacing: t.letterSpacing,
          textAlign: align,
        },
        style,
      ]}
    />
  );
}
