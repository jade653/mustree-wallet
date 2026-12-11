import type { Portfolio, TokenBalance } from '@mustree/wallet-core';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { BackspaceIcon, ChevronDownIcon } from '../../components/icons';
import { Screen } from '../../components/Screen';
import { PickerSheet } from '../../components/Sheet';
import { TokenIcon } from '../../components/TokenIcon';
import { useErrorText, useI18n } from '../../i18n';
import { compareDecimal, formatAmount, pressKey, shortAddress } from '../../lib/format';
import type { RootScreenProps } from '../../navigation/types';
import { colors } from '../../theme';
import { useWalletData } from '../../wallet/WalletData';
import { useWallet } from '../../wallet/WalletProvider';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'] as const;

/** Figma "보내기" (33:2): token pill, recipient, amount, keypad. */
export function SendAmountScreen({ navigation, route }: RootScreenProps<'SendAmount'>) {
  const { t, language } = useI18n();
  const errorText = useErrorText();
  const { client } = useWallet();
  const { account, network } = useWalletData();
  const { to } = route.params;
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [tokenId, setTokenId] = useState<string | undefined>(route.params.tokenId);
  const [amount, setAmount] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!account || !network) return;
    client
      .getPortfolio(account.id, network.chainId)
      .then((p) => {
        setPortfolio(p);
        setTokenId((id) => (id && p.tokens.some((tk) => tk.id === id) ? id : p.tokens[0]?.id));
      })
      .catch((err) => setError(errorText(err)));
  }, [client, account, network, errorText]);

  const token: TokenBalance | undefined = portfolio?.tokens.find((tk) => tk.id === tokenId);
  const over = token && amount ? compareDecimal(amount, token.balance) > 0 : false;
  const positive = /[1-9]/.test(amount) && !amount.endsWith('.');
  const canNext = Boolean(token && positive && !over && !busy);

  const next = async () => {
    if (!canNext || !token || !account || !network) return;
    const draft = { accountId: account.id, chainId: network.chainId, tokenId: token.id, to, amount };
    setBusy(true);
    setError(null);
    try {
      await client.reviewSend(draft);
      navigation.navigate('SendReview', { draft });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const hint = error ?? (over ? t('send.overBalance') : null);

  return (
    <Screen back footer={<Button label={t('common.next')} onPress={next} disabled={!canNext} loading={busy} />} contentStyle={styles.content}>
      <View style={styles.top}>
        <Pressable onPress={() => setPicking(true)} style={styles.pill} accessibilityRole="button" accessibilityLabel={t('send.pickToken')} disabled={!portfolio}>
          {token ? <TokenIcon symbol={token.symbol} size={32} /> : <View style={styles.pillIcon} />}
          <AppText variant="meta" weight={600}>
            {token?.symbol ?? ' '}
          </AppText>
          <ChevronDownIcon />
        </Pressable>

        <View style={styles.titleBlock}>
          <AppText variant="body" color={colors.textSecondary} style={styles.tight}>
            {t('send.to', { to: shortAddress(to) })}
          </AppText>
          <AppText weight={700} style={styles.question} accessibilityRole="header">
            {t('send.title')}
          </AppText>
        </View>

        <View style={styles.amountBlock}>
          <AppText variant="amount" color={amount ? colors.text : colors.placeholder} numberOfLines={1} adjustsFontSizeToFit accessibilityLiveRegion="polite">
            {`${amount ? formatAmount(amount, language, 18) + (amount.endsWith('.') ? '.' : '') : '0'} ${token?.symbol ?? ''}`}
          </AppText>
          {token ? (
            <View style={styles.availableRow}>
              <AppText variant="meta" color={hint ? colors.danger : colors.textSecondary} style={styles.flexShrink}>
                {hint ?? t('send.available', { amount: formatAmount(token.balance, language), symbol: token.symbol })}
              </AppText>
              <Pressable onPress={() => setAmount(token.balance)} style={styles.maxButton} accessibilityRole="button">
                <AppText variant="small" weight={600}>
                  {t('send.max')}
                </AppText>
              </Pressable>
            </View>
          ) : !error ? (
            <ActivityIndicator color={colors.textSecondary} style={styles.left} />
          ) : (
            <AppText variant="meta" color={colors.danger}>
              {error}
            </AppText>
          )}
        </View>
      </View>

      <View style={styles.keypad}>
        {KEYS.map((key) => (
          <Pressable
            key={key}
            onPress={() => {
              setError(null);
              setAmount((a) => pressKey(a, key));
            }}
            onLongPress={key === 'back' ? () => setAmount('') : undefined}
            accessibilityRole="button"
            accessibilityLabel={key === 'back' ? 'Delete' : key}
            style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
          >
            {key === 'back' ? <BackspaceIcon /> : <AppText style={styles.keyText}>{key}</AppText>}
          </Pressable>
        ))}
      </View>

      <PickerSheet
        visible={picking}
        title={t('send.pickToken')}
        selected={tokenId ?? null}
        options={(portfolio?.tokens ?? []).map((tk) => ({
          key: tk.id,
          label: tk.symbol,
          sub: formatAmount(tk.balance, language),
          left: <TokenIcon symbol={tk.symbol} size={32} />,
        }))}
        onSelect={(id) => {
          setTokenId(id);
          setAmount('');
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 4 },
  top: { gap: 22 },
  pill: {
    alignSelf: 'flex-start',
    height: 44,
    paddingLeft: 6,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 22,
    backgroundColor: colors.surface,
  },
  pillIcon: { width: 32, height: 32 },
  titleBlock: { gap: 6 },
  question: { fontSize: 24, letterSpacing: -0.2 },
  amountBlock: { gap: 10 },
  availableRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flexShrink: { flexShrink: 1 },
  maxButton: { height: 30, paddingHorizontal: 10, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  left: { alignSelf: 'flex-start' },
  tight: { lineHeight: undefined },
  keypad: { marginTop: 'auto', marginHorizontal: -12, flexDirection: 'row', flexWrap: 'wrap' },
  key: { width: '33.333%', height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  keyPressed: { backgroundColor: colors.surface },
  keyText: { fontSize: 24, fontFamily: 'Pretendard-Medium', color: colors.text },
});
