import { errorCodeOf } from '@mustree/wallet-core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { RoundCheck } from '../../components/icons';
import { Screen, ScreenTitle } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { useErrorText, useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { useWallet } from '../../wallet/WalletProvider';

/**
 * Figma "지갑 지우기" (88:2), the "log out": two confirmations and the password, because the
 * only way back is the 12 words and the company cannot recover them.
 */
export function ResetScreen({ navigation }: RootScreenProps<'Reset'>) {
  const t = useT();
  const errorText = useErrorText();
  const { client, refreshStatus } = useWallet();
  const [wroteDown, setWroteDown] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = wroteDown && understood && password.length > 0 && !busy;

  const reset = async () => {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      await client.resetWallet(password);
      setPassword('');
      await refreshStatus();
    } catch (err) {
      setError(errorCodeOf(err) === 'WRONG_PASSWORD' ? t('unlock.wrong') : errorText(err));
      setBusy(false);
    }
  };

  return (
    <Screen
      back
      footer={
        <>
          <Button variant="secondary" label={t('common.cancel')} onPress={() => navigation.goBack()} />
          <Button variant="danger" label={t('reset.confirm')} onPress={reset} disabled={!ready} loading={busy} />
        </>
      }
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <ScreenTitle title={t('reset.title')} subtitle={t('reset.subtitle')} />
        <View>
          <CheckRow checked={wroteDown} onToggle={() => setWroteDown((v) => !v)} label={t('reset.check1')} />
          <CheckRow checked={understood} onToggle={() => setUnderstood((v) => !v)} label={t('reset.check2')} />
        </View>
        <TextField
          label={t('password.label')}
          placeholder={t('reset.passwordPlaceholder')}
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            setError(null);
          }}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          autoComplete="current-password"
          returnKeyType="done"
          onSubmitEditing={reset}
          message={error ? { text: error, tone: 'error' } : null}
        />
      </ScrollView>
    </Screen>
  );
}

function CheckRow({ checked, onToggle, label }: { checked: boolean; onToggle: () => void; label: string }) {
  return (
    <Pressable onPress={onToggle} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} style={styles.checkRow}>
      <RoundCheck checked={checked} />
      <AppText variant="body" style={styles.checkLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { gap: 28, paddingBottom: 24 },
  checkRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkLabel: { flex: 1, lineHeight: undefined },
});
