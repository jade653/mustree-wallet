import * as Clipboard from 'expo-clipboard';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card, InfoRow } from '../../components/Card';
import { CopyIcon, ResultCheckIcon, ResultFailedIcon, ResultPendingIcon } from '../../components/icons';
import { useToast } from '../../components/Toast';
import { useI18n } from '../../i18n';
import { formatAmount, shortAddress } from '../../lib/format';
import type { RootScreenProps } from '../../navigation/types';
import { colors } from '../../theme';
import { useRecentSends } from '../../wallet/RecentSends';

/**
 * Figma "보낸 결과" (4:2) draws only the success state. Pending and failed use the same
 * layout with their own icon, color and text.
 */
export function SendResultScreen({ navigation, route }: RootScreenProps<'SendResult'>) {
  const { t, language } = useI18n();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const send = useRecentSends().get(route.params.txId);
  const done = () => navigation.popTo('Tabs');

  const state = send?.status?.state ?? 'pending';
  const amount = send ? formatAmount(send.amount, language, 18) : '';
  const symbol = send?.symbol ?? '';
  const hash = send?.status?.hash ?? send?.hash ?? null;

  const view =
    state === 'success'
      ? { icon: <ResultCheckIcon />, bg: colors.primary, title: t('result.successTitle', { amount, symbol }), status: t('result.statusSuccess'), color: colors.success }
      : state === 'failed'
        ? { icon: <ResultFailedIcon />, bg: colors.badgeFailed, title: t('result.failedTitle'), status: t('result.statusFailed'), color: colors.danger }
        : { icon: <ResultPendingIcon />, bg: colors.surfaceRaised, title: t('result.pendingTitle', { amount, symbol }), status: t('result.statusPending'), color: colors.warning };

  const reason = send?.status?.state === 'failed' ? t(`result.reason.${send.status.reason}`) : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.hero}>
          <View style={[styles.circle, { backgroundColor: view.bg }]}>{view.icon}</View>
          <View style={styles.heroText}>
            <AppText variant="title" align="center" accessibilityRole="header" accessibilityLiveRegion="polite">
              {view.title}
            </AppText>
            {send ? (
              <AppText variant="body" color={colors.textSecondary} align="center">
                {state === 'failed' && reason ? reason : t('result.to', { to: shortAddress(send.to) })}
              </AppText>
            ) : null}
          </View>
        </View>
        <Card>
          <View style={styles.rows}>
            <InfoRow label={t('result.status')} value={view.status} valueColor={view.color} />
            {hash ? (
              <InfoRow
                label={t('result.hash')}
                right={
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={hash}
                    onPress={async () => {
                      await Clipboard.setStringAsync(hash);
                      toast(t('common.copied'));
                    }}
                    style={styles.hash}
                    hitSlop={6}
                  >
                    <AppText variant="body" weight={500} color={colors.primarySoft} style={styles.hashText}>
                      {shortAddress(hash)}
                    </AppText>
                    <CopyIcon />
                  </Pressable>
                }
              />
            ) : null}
          </View>
        </Card>
        {state === 'failed' ? (
          <AppText variant="caption" color={colors.textSecondary} align="center">
            {t('result.failedNote')}
          </AppText>
        ) : null}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(28, insets.bottom + 12) }]}>
        <Button label={t('common.confirm')} onPress={done} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  body: { flexGrow: 1, paddingTop: 56, paddingHorizontal: 24, gap: 24, paddingBottom: 24 },
  hero: { flexGrow: 1, minHeight: 320, alignItems: 'center', justifyContent: 'center', gap: 20 },
  circle: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  heroText: { alignItems: 'center', gap: 8 },
  rows: { gap: 14 },
  hash: { height: 24, flexDirection: 'row', alignItems: 'center', gap: 6 },
  hashText: { lineHeight: 24 },
  footer: { paddingTop: 12, paddingHorizontal: 20, flexDirection: 'row' },
});
