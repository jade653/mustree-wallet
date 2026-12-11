import type { ActivityItem, Portfolio } from '@mustree/wallet-core';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ChevronDownIcon, ChevronRightIcon, LockIcon, RowChevron } from '../../components/icons';
import { MustreeLogo } from '../../components/Logo';
import { TokenIcon } from '../../components/TokenIcon';
import { WalletSheets, type WalletSheetKind } from '../../components/WalletSheets';
import { useI18n } from '../../i18n';
import { accountName, formatAmount, shortAddress } from '../../lib/format';
import type { TabScreenProps } from '../../navigation/types';
import { colors, space } from '../../theme';
import { useRecentSends } from '../../wallet/RecentSends';
import { useWalletData } from '../../wallet/WalletData';
import { useWallet } from '../../wallet/WalletProvider';

/** Figma "홈" (98:2). */
export function HomeScreen({ navigation }: TabScreenProps<'Home'>) {
  const insets = useSafeAreaInsets();
  const { t, language } = useI18n();
  const { client, refreshStatus } = useWallet();
  const { account, network, version } = useWalletData();
  const { sends } = useRecentSends();
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [pending, setPending] = useState<ActivityItem[]>([]);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState<WalletSheetKind>(null);

  const load = useCallback(async () => {
    if (!account || !network) return;
    try {
      const [p, a] = await Promise.all([
        client.getPortfolio(account.id, network.chainId),
        client.getActivity(account.id, network.chainId).catch(() => null),
      ]);
      setPortfolio(p);
      setPending(a?.items.filter((i) => i.status === 'pending' && i.kind === 'send') ?? []);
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
    setPortfolio(null);
    void load();
  }, [version, load]);

  const lock = async () => {
    await client.lock();
    await refreshStatus();
  };

  const mySending = sends.filter((s) => s.chainId === network?.chainId && (!s.status || s.status.state === 'pending'));

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <MustreeLogo width={28} />
        <Pressable onPress={() => setSheet('network')} style={styles.networkButton} accessibilityRole="button" accessibilityLabel={t('network.pick')}>
          <AppText variant="meta">{network?.name ?? ' '}</AppText>
          <ChevronDownIcon />
        </Pressable>
        <View style={styles.flex} />
        <Pressable onPress={lock} style={styles.lockButton} accessibilityRole="button" accessibilityLabel={t('home.lock')}>
          <LockIcon />
        </Pressable>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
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
        <Card style={styles.balanceCard}>
          <Pressable onPress={() => setSheet('account')} style={styles.accountRow} accessibilityRole="button" accessibilityLabel={t('account.pick')}>
            <AppText variant="meta" color={colors.textSecondary}>
              {account ? accountName(t, account) : ' '}
            </AppText>
            <AppText variant="meta" color={colors.textMuted}>
              {account ? shortAddress(account.address) : ''}
            </AppText>
            <ChevronRightIcon />
          </Pressable>
          <View style={styles.balance}>
            {portfolio ? (
              <AppText variant="balance" numberOfLines={1} adjustsFontSizeToFit>
                {`${formatAmount(portfolio.nativeBalance, language)} ${portfolio.nativeSymbol}`}
              </AppText>
            ) : failed ? (
              <AppText variant="body" color={colors.textSecondary}>
                {t('home.loadFailed')}
              </AppText>
            ) : (
              <ActivityIndicator color={colors.textSecondary} style={styles.balanceLoading} />
            )}
          </View>
          <View style={styles.actions}>
            <Button variant="secondary" label={t('home.receive')} onPress={() => navigation.navigate('Receive')} />
            <Button label={t('home.send')} onPress={() => navigation.navigate('SendTo')} />
          </View>
        </Card>

        <Card style={styles.tokensCard}>
          <View style={styles.tokensHeader}>
            <AppText variant="section" accessibilityRole="header">
              {t('home.myTokens')}
            </AppText>
            <Pressable onPress={() => navigation.navigate('AddToken')} style={styles.addToken} accessibilityRole="button" hitSlop={4}>
              <AppText variant="label" weight={400} color={colors.textSecondary}>
                {t('home.addToken')}
              </AppText>
            </Pressable>
          </View>
          <View style={styles.tokenList}>
            {failed && !portfolio ? (
              <View style={styles.tokenState}>
                <AppText variant="caption" color={colors.textSecondary}>
                  {t('home.loadFailed')}
                </AppText>
                <Pressable onPress={load} accessibilityRole="button" hitSlop={6}>
                  <AppText variant="label" color={colors.primarySoft}>
                    {t('common.retry')}
                  </AppText>
                </Pressable>
              </View>
            ) : !portfolio ? (
              <View style={styles.tokenState}>
                <ActivityIndicator color={colors.textSecondary} />
              </View>
            ) : portfolio.tokens.length === 0 ? (
              <View style={styles.tokenState}>
                <AppText variant="caption" color={colors.textSecondary}>
                  {t('home.emptyTokens')}
                </AppText>
              </View>
            ) : (
              portfolio.tokens.map((token) => (
                <Pressable
                  key={token.id}
                  onPress={() => navigation.navigate('SendTo', { tokenId: token.id })}
                  style={({ pressed }) => [styles.tokenRow, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <TokenIcon symbol={token.symbol} />
                  <View style={styles.tokenName}>
                    <AppText variant="body" style={styles.tight}>
                      {token.symbol}
                    </AppText>
                    <AppText variant="small" color={colors.textSecondary} numberOfLines={1}>
                      {token.name}
                    </AppText>
                  </View>
                  <AppText variant="bodyStrong" weight={400} numberOfLines={1}>
                    {formatAmount(token.balance, language)}
                  </AppText>
                </Pressable>
              ))
            )}
          </View>
        </Card>

        {mySending.map((s) => (
          <Card key={s.txId} style={styles.pendingCard} onPress={() => navigation.navigate('SendResult', { txId: s.txId })}>
            <PendingRow title={t('home.sending', { symbol: s.symbol, amount: formatAmount(s.amount, language) })} sub={t('home.sendingSub')} />
          </Card>
        ))}
        {pending.map((item) => (
          <Card key={item.id} style={styles.pendingCard} onPress={() => navigation.navigate('Activity')}>
            <PendingRow
              title={t('home.sending', { symbol: item.symbol ?? '', amount: item.amount ? formatAmount(item.amount, language) : '' })}
              sub={t('home.sendingSub')}
            />
          </Card>
        ))}
      </ScrollView>
      <WalletSheets open={sheet} onClose={() => setSheet(null)} />
    </View>
  );
}

function PendingRow({ title, sub }: { title: string; sub: string }) {
  return (
    <View style={styles.pendingRow}>
      <View style={styles.flex}>
        <AppText variant="body" style={styles.tight}>
          {title}
        </AppText>
        <AppText variant="small" color={colors.textSecondary}>
          {sub}
        </AppText>
      </View>
      <RowChevron size={20} color={colors.textSecondary} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { height: space.headerHeight, paddingLeft: 20, paddingRight: 12, flexDirection: 'row', alignItems: 'center' },
  networkButton: { marginLeft: 10, height: 36, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10 },
  lockButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 4, paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  balanceCard: { paddingTop: 22 },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  balance: { paddingTop: 10, minHeight: 49, justifyContent: 'center' },
  balanceLoading: { alignSelf: 'flex-start' },
  actions: { paddingTop: 20, flexDirection: 'row', gap: 8 },
  tokensCard: { paddingTop: 18, paddingBottom: 10 },
  tokensHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addToken: { minHeight: 40, justifyContent: 'center' },
  tokenList: { paddingTop: 6 },
  tokenState: { minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 8 },
  tokenRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14 },
  tokenName: { flex: 1, gap: 2 },
  tight: { lineHeight: undefined },
  pressed: { opacity: 0.7 },
  pendingCard: { paddingVertical: 18 },
  pendingRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
