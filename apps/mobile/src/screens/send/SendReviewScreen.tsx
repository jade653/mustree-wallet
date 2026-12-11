import type { TransactionReview } from '@mustree/wallet-core';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { GroupedAddress } from '../../components/Address';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card, InfoRow } from '../../components/Card';
import { Screen } from '../../components/Screen';
import { TokenIcon } from '../../components/TokenIcon';
import { useErrorText, useI18n } from '../../i18n';
import { accountName, formatAmount, shortAddress } from '../../lib/format';
import type { RootScreenProps } from '../../navigation/types';
import { colors } from '../../theme';
import { useRecentSends } from '../../wallet/RecentSends';
import { useWalletData } from '../../wallet/WalletData';
import { useWallet } from '../../wallet/WalletProvider';

/** Figma "보내기 확인" (34:2). Shows what the wallet says it will do; the UI does not guess. */
export function SendReviewScreen({ navigation, route }: RootScreenProps<'SendReview'>) {
  const { t, language } = useI18n();
  const errorText = useErrorText();
  const { client } = useWallet();
  const { bump } = useWalletData();
  const recent = useRecentSends();
  const { draft } = route.params;
  const [review, setReview] = useState<TransactionReview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    client
      .reviewSend(draft)
      .then(setReview)
      .catch((err) => setError(errorText(err)));
  }, [client, draft, errorText]);

  const action = review?.action;
  const symbol = action?.type === 'nativeTransfer' ? action.symbol : action?.type === 'tokenTransfer' ? action.token.symbol : '';
  const amount = formatAmount(draft.amount, language, 18);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const tx = await client.submitSend(draft);
      recent.add({ txId: tx.txId, hash: tx.hash, amount: draft.amount, symbol, to: draft.to, chainId: draft.chainId });
      bump();
      navigation.reset({ index: 1, routes: [{ name: 'Tabs' }, { name: 'SendResult', params: { txId: tx.txId } }] });
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Screen
      back
      footer={
        <>
          <Button variant="secondary" label={t('common.cancel')} onPress={() => navigation.popTo('Tabs')} fill={false} style={styles.cancel} />
          <Button label={t('review.send')} onPress={send} disabled={!review} loading={busy} />
        </>
      }
    >
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.top}>
          <TokenIcon symbol={symbol || null} size={64} />
          <AppText weight={700} align="center" style={styles.title} accessibilityRole="header">
            {t('review.title', { to: shortAddress(draft.to), amount, symbol })}
          </AppText>
        </View>
        {review ? (
          <Card>
            <View style={styles.rows}>
              <InfoRow
                label={t('review.recipient')}
                right={<GroupedAddress address={review.counterparty?.address ?? draft.to} variant="body" weight={500} align="right" style={styles.address} />}
              />
              <InfoRow label={t('review.network')} value={review.network.name} />
              <InfoRow
                label={t('review.fee')}
                value={review.fee ? t('review.feeMax', { amount: formatAmount(review.fee.amount, language, 18), symbol: review.fee.symbol }) : t('review.feeNone')}
              />
              <InfoRow label={t('review.account')} value={accountName(t, review.account)} />
            </View>
          </Card>
        ) : !error ? (
          <ActivityIndicator color={colors.textSecondary} />
        ) : null}
        {review?.counterparty?.firstInteraction ? (
          <AppText variant="caption" color={colors.warning} align="center">
            {t('review.firstTime')}
          </AppText>
        ) : null}
        {error ? (
          <AppText variant="caption" color={colors.danger} align="center" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
        <AppText variant="caption" color={colors.textSecondary} align="center">
          {t('review.irreversible')}
        </AppText>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 28, paddingBottom: 24 },
  top: { paddingTop: 16, alignItems: 'center', gap: 20 },
  title: { fontSize: 24, lineHeight: 34.08, letterSpacing: -0.2 },
  rows: { gap: 14 },
  address: { flexShrink: 1, maxWidth: 236, lineHeight: 24.8 },
  cancel: { width: 112 },
});
