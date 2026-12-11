import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../components/AppText';
import { ActivityIcon, HomeIcon, SettingsIcon } from '../components/icons';
import { useT, type StringKey } from '../i18n';
import { colors } from '../theme';

const ITEMS: Record<string, { icon: typeof HomeIcon; label: StringKey }> = {
  Home: { icon: HomeIcon, label: 'tabs.home' },
  Activity: { icon: ActivityIcon, label: 'tabs.activity' },
  Settings: { icon: SettingsIcon, label: 'tabs.settings' },
};

/** Figma "Navigation": 1px top border, padding 8 / 24, 24px icons, 11px labels. */
export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const t = useT();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(24, insets.bottom) }]} accessibilityRole="tablist">
      {state.routes.map((route, index) => {
        const item = ITEMS[route.name];
        if (!item) return null;
        const focused = state.index === index;
        const color = focused ? colors.text : colors.textTertiary;
        const Icon = item.icon;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            onPress={() => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
            }}
            style={styles.item}
          >
            <Icon color={color} />
            <AppText variant="tab" color={color}>
              {t(item.label)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  item: { flex: 1, maxWidth: 130, paddingVertical: 6, alignItems: 'center', gap: 4 },
});
