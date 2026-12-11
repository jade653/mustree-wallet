import { StyleSheet, View } from 'react-native';

import { colors } from '../theme';
import { AppText } from './AppText';
import { ActivityBadge, WTokenMark, type BadgeKind } from './icons';
import { MstMark } from './Logo';

const PALETTE = ['#6C66E4', '#2FBF9B', '#E0A43A', '#E0607E', '#4C8DF0', '#9B6BE0'];

function tint(symbol: string): string {
  let h = 0;
  for (const ch of symbol) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length] ?? colors.primary;
}

/**
 * Token picture. The design has artwork only for MST and wMST; other tokens get a
 * colored circle with the first letter until real token logos exist.
 */
export function TokenIcon({ symbol, size = 40, badge }: { symbol: string | null; size?: number; badge?: BadgeKind }) {
  let mark;
  if (symbol === 'wMST') mark = <WTokenMark size={size} id={`w${size}`} />;
  else if (symbol === 'MST') mark = <MstMark size={size} />;
  else
    mark = (
      <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: symbol ? tint(symbol) : colors.surfaceRaised }]}>
        <AppText weight={700} color={colors.onPrimary} style={{ fontSize: size * 0.4, lineHeight: size * 0.5 }}>
          {symbol ? symbol.slice(0, 1).toUpperCase() : '·'}
        </AppText>
      </View>
    );
  return (
    <View style={{ width: size, height: size }}>
      {mark}
      {badge ? (
        <View style={styles.badge} pointerEvents="none">
          <ActivityBadge kind={badge} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  // 20px badge at right/bottom -3, drawn 25px wide to include its 2.5px ring.
  badge: { position: 'absolute', right: -5.5, bottom: -5.5 },
});
