import { useNavigation } from '@react-navigation/native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '../i18n';
import { colors, space } from '../theme';
import { AppText } from './AppText';
import { BackIcon } from './icons';

interface ScreenProps {
  children: ReactNode;
  /** Back button in the 56px header (Figma "Link - 뒤로"). */
  back?: boolean | (() => void);
  /** Right side of the header, e.g. the "1/3" step counter. */
  headerRight?: ReactNode;
  /** A plain title header instead of the back button (tab screens). */
  headerTitle?: string;
  /** Pinned bottom area for the main buttons (padding 12 / 20 / 28). */
  footer?: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** Tab screens: the tab bar already covers the bottom safe area. */
  inTabs?: boolean;
  /** Stack the footer items (welcome screen: button over a text link, gap 4). */
  footerColumn?: boolean;
  /** Content top padding when there is no header (unlock screen: 24). */
  noHeaderTop?: number;
}

export function Screen({ children, back, headerRight, headerTitle, footer, scroll, contentStyle, inTabs, footerColumn, noHeaderTop }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const t = useT();
  const onBack = typeof back === 'function' ? back : () => navigation.goBack();
  const hasHeader = Boolean(back || headerRight || headerTitle);

  const body = (
    <View style={[styles.content, !hasHeader && noHeaderTop !== undefined && { paddingTop: noHeaderTop }, contentStyle]}>{children}</View>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {hasHeader && (
        <View style={[styles.header, headerTitle ? styles.headerTitle : null]}>
          {headerTitle ? (
            <AppText variant="heading" accessibilityRole="header">
              {headerTitle}
            </AppText>
          ) : back ? (
            <Pressable onPress={onBack} style={styles.back} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={4}>
              <BackIcon />
            </Pressable>
          ) : (
            <View />
          )}
          <View style={styles.headerRight}>{headerRight}</View>
        </View>
      )}
      {scroll ? (
        <ScrollView style={styles.flex} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
      ) : (
        body
      )}
      {footer ? (
        <View
          style={[
            styles.footer,
            footerColumn && styles.footerColumn,
            { paddingBottom: inTabs ? 12 : Math.max(28, insets.bottom + 12) },
          ]}
        >
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: {
    height: space.headerHeight,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: { paddingHorizontal: space.screenX },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerRight: { paddingRight: 8, flexDirection: 'row', alignItems: 'center' },
  content: { flex: 1, paddingTop: 8, paddingHorizontal: space.screenX },
  scrollContent: { flexGrow: 1 },
  footer: { paddingTop: 12, paddingHorizontal: space.ctaX, flexDirection: 'row', gap: 8 },
  footerColumn: { flexDirection: 'column', gap: 4 },
});

/** Title + optional subtitle block used at the top of most screens (gap 8). */
export function ScreenTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ gap: 8 }}>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      {subtitle ? (
        <AppText variant="body" color={colors.textSecondary}>
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
}
