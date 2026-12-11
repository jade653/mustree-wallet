import type { ActivityItem, ActivityList } from '@mustree/wallet-core';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import type { BadgeKind } from '../../components/icons';
import { Screen } from '../../components/Screen';
import { TokenIcon } from '../../components/TokenIcon';
import { useI18n, type Translate } from '../../i18n';
import { dayLabel, formatAmount, formatTime, shortAddress } from '../../lib/format';
import type { TabScreenProps } from '../../navigation/types';
import { colors } from '../../theme';
import { useWalletData } from '../../wallet/WalletData';
import { useWallet } from '../../wallet/WalletProvider';

type Filter = 'all' | 'sent' | 'received';
const FILTERS: { key: Filter; label: 'activity.all' | 'activity.sent' | 'activity.received' }[] = [
  { key: 'all', label: 'activity.all' },
  { key: 'sent', label: 'activity.sent' },
  { key: 'received', label: 'activity.received' },
];

/** Figma "활동" (106:2). */
export function ActivityScreen(_: TabScreenProps<'Activity'>) {
  const { t, language } = useI18n();
  const { client } = useWallet();
  const { account, network, version } = useWalletData();
  const [list, setList] = useState<ActivityList | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!account || !network) return;
    try {
      setList(await client.getActivity(account.id, network.chainId));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [client, account, network]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  useEffect(() => {
    setList(null);
    void load();
  }, [version, load]);

  const items = (list?.items ?? []).filter((i) =>
    filter === 'all' ? true : filter === 'received' ? i.kind === 'receive' : i.kind !== 'receive',
  );

  // Group by day, newest first (the wallet already sorts newest first).
  const groups: { label: string; items: ActivityItem[] }[] = [];
  for (const item of items) {
    const label = dayLabel(item.timestamp, language, t);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }

  return (
    <Screen headerTitle={t('activity.title')} inTabs contentStyle={styles.content}>
      <View style={styles.chips} accessibilityRole="tablist">
        {FILTERS.map((f) => {
          const active = f.key === filter;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <AppText variant="label" weight={active ? 600 : 400} color={active ? colors.bg : colors.textSecondary}>
                {t(f.label)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.textSecondary}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        {list?.receivedUnavailable ? (
          <AppText variant="caption" color={colors.warning} style={styles.notice}>
            {t('activity.receivedUnavailable')}
          </AppText>
        ) : null}
        {failed && !list ? (
          <View style={styles.state}>
            <AppText variant="body" color={colors.textSecondary}>
              {t('activity.loadFailed')}
            </AppText>
            <Pressable onPress={load} accessibilityRole="button" hitSlop={6}>
              <AppText variant="label" color={colors.primarySoft}>
                {t('common.retry')}
              </AppText>
            </Pressable>
          </View>
        ) : !list ? (
          <View style={styles.state}>
            <ActivityIndicator color={colors.textSecondary} />
          </View>
        ) : groups.length === 0 ? (
          <View style={styles.state}>
            <AppText variant="body" color={colors.textSecondary}>
              {t('activity.empty')}
            </AppText>
          </View>
        ) : (
          groups.map((g, gi) => (
            <View key={g.label}>
              <AppText variant="label" color={colors.textSecondary} style={[styles.day, gi > 0 && styles.dayLater]} accessibilityRole="header">
                {g.label}
              </AppText>
              {g.items.map((item) => (
                <ActivityRow key={item.id} item={item} t={t} language={language} />
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

function badgeFor(item: ActivityItem): BadgeKind | undefined {
  if (item.status === 'failed') return 'failed';
  if (item.kind === 'send') return 'send';
  if (item.kind === 'receive') return 'receive';
  if (item.kind === 'approve') return 'approve';
  return undefined;
}

function ActivityRow({ item, t, language }: { item: ActivityItem; t: Translate; language: 'ko' | 'en' }) {
  const time = formatTime(item.timestamp, language);
  const kindLabel = item.kind === 'approve' ? t('activity.approve') : item.kind === 'contractCall' ? t('activity.contract') : null;
  const meta = kindLabel ? `${time} · ${kindLabel}` : `${time} ${item.symbol ?? ''}`;
  const amount =
    item.amount && (item.kind === 'send' || item.kind === 'receive')
      ? `${item.kind === 'receive' ? '+' : '−'}${formatAmount(item.amount, language)}`
      : item.amount && item.kind === 'approve'
        ? `${formatAmount(item.amount, language)} ${item.symbol ?? ''}`
        : null;
  const status =
    item.status === 'pending'
      ? { text: t('activity.pending'), color: colors.warning }
      : item.status === 'failed'
        ? { text: t('activity.failed'), color: colors.danger }
        : null;
  return (
    <View style={styles.row}>
      <TokenIcon symbol={item.symbol} badge={badgeFor(item)} />
      <View style={styles.rowMain}>
        <AppText variant="body" style={styles.tight}>
          {shortAddress(item.counterparty)}
        </AppText>
        <AppText variant="small" color={colors.textSecondary}>
          {meta}
        </AppText>
      </View>
      <View style={styles.rowEnd}>
        {amount ? (
          <AppText variant="body" color={item.kind === 'receive' ? colors.success : colors.text} style={styles.tight}>
            {amount}
          </AppText>
        ) : null}
        {status ? (
          <AppText variant="small" weight={500} color={status.color}>
            {status.text}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingTop: 4, gap: 16 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  chipActive: { backgroundColor: colors.text },
  list: { paddingBottom: 24 },
  notice: { paddingBottom: 8 },
  state: { minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: 8 },
  day: { paddingTop: 8, paddingBottom: 4 },
  dayLater: { paddingTop: 20 },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 14 },
  rowMain: { flex: 1, gap: 3 },
  rowEnd: { alignItems: 'flex-end', gap: 3 },
  tight: { lineHeight: undefined },
});
