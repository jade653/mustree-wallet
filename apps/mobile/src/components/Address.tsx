import type { TextStyle } from 'react-native';

import { groupAddress } from '../lib/format';
import { colors } from '../theme';
import { AppText, type AppTextProps } from './AppText';

/**
 * Full address in 4-character groups, alternating white / gray so it is easy to compare
 * (receive card and send review, as in Figma).
 */
export function GroupedAddress({ address, style, ...rest }: { address: string; style?: TextStyle } & Omit<AppTextProps, 'children'>) {
  const groups = groupAddress(address);
  return (
    <AppText {...rest} style={style} selectable accessibilityLabel={address}>
      {groups.map((g, i) => (
        <AppText key={i} {...rest} color={i % 2 === 0 ? colors.text : colors.textSecondary}>
          {g}
          {i < groups.length - 1 ? ' ' : ''}
        </AppText>
      ))}
    </AppText>
  );
}
