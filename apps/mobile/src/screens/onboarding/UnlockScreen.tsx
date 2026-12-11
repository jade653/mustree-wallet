import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { MustreeLogo } from '../../components/Logo';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { TextLink } from '../../components/TextLink';
import { errorCodeOf } from '@mustree/wallet-core';
import { useErrorText, useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { colors } from '../../theme';
import { useWallet } from '../../wallet/WalletProvider';

/** Figma "잠금 해제" (15:2). No back button: this is the door. */
export function UnlockScreen({ navigation }: RootScreenProps<'Unlock'>) {
  const t = useT();
  const errorText = useErrorText();
  const { client, demo, refreshStatus } = useWallet();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await client.unlock(password);
      setPassword('');
      await refreshStatus();
    } catch (err) {
      setError(errorCodeOf(err) === 'WRONG_PASSWORD' ? t('unlock.wrong') : errorText(err));
      setBusy(false);
    }
  };

  return (
    <Screen noHeaderTop={24} footer={<Button label={t('common.confirm')} onPress={submit} disabled={!password} loading={busy} />}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <MustreeLogo width={48} />
        <AppText variant="title" accessibilityRole="header">
          {t('unlock.title')}
        </AppText>
        <View style={styles.field}>
          <TextField
            label={t('password.label')}
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              setError(null);
            }}
            secureTextEntry
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="password"
            autoComplete="current-password"
            returnKeyType="done"
            onSubmitEditing={submit}
            message={error ? { text: error, tone: 'error' } : null}
          />
          <TextLink label={t('unlock.forgot')} underline size={15} style={styles.forgot} onPress={() => navigation.navigate('Forgot')} />
          {demo ? (
            <AppText variant="small" color={colors.textMuted}>
              {t('unlock.demoHint', { password: demo.password })}
            </AppText>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 28, paddingBottom: 24 },
  field: { gap: 12 },
  forgot: { alignSelf: 'flex-start' },
});
