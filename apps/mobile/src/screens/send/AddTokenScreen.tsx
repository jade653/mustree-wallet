import { isAddressShape, type TokenInfo } from '@mustree/wallet-core';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card, InfoRow } from '../../components/Card';
import { Screen, ScreenTitle } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { useToast } from '../../components/Toast';
import { TokenIcon } from '../../components/TokenIcon';
import { useErrorText, useI18n } from '../../i18n';
import { formatAmount } from '../../lib/format';
import type { RootScreenProps } from '../../navigation/types';
import { colors } from '../../theme';
import { useWalletData } from '../../wallet/WalletData';
import { useWallet } from '../../wallet/WalletProvider';
import { PasteButton } from './PasteButton';

/** Figma "토큰 추가" (32:2). The token is read from the chain before it can be added. */
export function AddTokenScreen({ navigation }: RootScreenProps<'AddToken'>) {
  const { t, language } = useI18n();
  const errorText = useErrorText();
  const toast = useToast();
  const { client } = useWallet();
  const { account, network, bump } = useWalletData();
  const [address, setAddress] = useState('');
  const [info, setInfo] = useState<TokenInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const shapeOk = isAddressShape(address);

  useEffect(() => {
    setInfo(null);
    setError(null);
    if (!shapeOk || !account || !network) return;
    let cancelled = false;
    setChecking(true);
    const timer = setTimeout(() => {
      client
        .lookupToken(account.id, network.chainId, address.trim())
        .then((result) => !cancelled && setInfo(result))
        .catch((err) => !cancelled && setError(errorText(err)))
        .finally(() => !cancelled && setChecking(false));
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setChecking(false);
    };
  }, [address, shapeOk, account, network, client, errorText]);

  const add = async () => {
    if (!info || !network) return;
    setBusy(true);
    try {
      await client.addToken(network.chainId, info.contract);
      bump();
      toast(t('addToken.add'));
      navigation.goBack();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const message = error
    ? { text: error, tone: 'error' as const }
    : address.length > 0 && !shapeOk
      ? { text: t('sendTo.invalid'), tone: 'error' as const }
      : null;

  return (
    <Screen back footer={<Button label={t('addToken.add')} onPress={add} disabled={!info} loading={busy} />}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <ScreenTitle title={t('addToken.title')} />
        <TextField
          label={t('addToken.label')}
          placeholder="0x…"
          value={address}
          onChangeText={setAddress}
          strong
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          message={message}
          right={<PasteButton onPaste={setAddress} />}
        />
        {checking ? (
          <View style={styles.checking}>
            <ActivityIndicator color={colors.textSecondary} />
            <AppText variant="caption" color={colors.textSecondary}>
              {t('addToken.checking')}
            </AppText>
          </View>
        ) : null}
        {info ? (
          <Card>
            <View style={styles.tokenHead}>
              <TokenIcon symbol={info.symbol} size={48} />
              <View style={styles.tokenText}>
                <AppText variant="section">{info.symbol}</AppText>
                <AppText variant="label" weight={400} color={colors.textSecondary}>
                  {info.name}
                </AppText>
              </View>
            </View>
            <View style={styles.rows}>
              <InfoRow label={t('addToken.myBalance')} value={`${formatAmount(info.balance, language)} ${info.symbol}`} />
              <InfoRow label={t('addToken.decimals')} value={String(info.decimals)} />
            </View>
          </Card>
        ) : null}
        <AppText variant="caption" color={colors.textSecondary}>
          {t('addToken.warning')}
        </AppText>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 28, paddingBottom: 24 },
  checking: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tokenHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  tokenText: { gap: 2, flex: 1 },
  rows: { paddingTop: 18, gap: 12 },
});
