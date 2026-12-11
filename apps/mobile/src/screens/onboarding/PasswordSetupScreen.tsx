import { errorCodeOf } from '@mustree/wallet-core';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Screen, ScreenTitle } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { useToast } from '../../components/Toast';
import { useErrorText, useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { colors } from '../../theme';
import { onboardingSecrets } from '../../wallet/onboardingSecrets';
import { useWalletData } from '../../wallet/WalletData';
import { useWallet } from '../../wallet/WalletProvider';

const MIN_LENGTH = 8;

/**
 * Figma "비밀번호 정하기" (85:2). Used twice: creating a wallet (then the 12 words follow) and
 * importing one (the words were typed first, so this finishes the import).
 */
export function PasswordSetupScreen({ navigation, route }: RootScreenProps<'CreatePassword' | 'ImportPassword'>) {
  const t = useT();
  const errorText = useErrorText();
  const { client, demo, refreshStatus, replaceWallet } = useWallet();
  const { discoverAccounts } = useWalletData();
  const toast = useToast();
  const isImport = route.name === 'ImportPassword';
  const replace = route.name === 'ImportPassword' && (route.params?.replace ?? false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const longEnough = password.length >= MIN_LENGTH;
  const matches = confirm.length > 0 && confirm === password;
  const canSubmit = longEnough && matches && !busy;

  const confirmMessage =
    confirm.length === 0 ? null : matches ? { text: t('password.match'), tone: 'ok' as const } : { text: t('password.mismatch'), tone: 'error' as const };
  const passwordMessage = password.length > 0 && !longEnough ? { text: t('password.tooShort'), tone: 'error' as const } : null;

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      if (isImport) {
        const words = onboardingSecrets.getImportWords();
        if (!words) {
          navigation.goBack();
          return;
        }
        try {
          await (replace ? replaceWallet : client.importWallet.bind(client))({ words, password });
        } catch (err) {
          // The wallet checks the words against the BIP-39 list and checksum only here.
          setError(errorCodeOf(err) === 'INVALID_INPUT' ? t('import.badPhrase') : errorText(err));
          return;
        }
        onboardingSecrets.clear();
        // The real wallet is open after importing. The demo one stays locked and only
        // opens with its demo password (the unlock screen shows it).
        if ((await client.getStatus()).locked) await client.unlock(password).catch(() => undefined);
        await refreshStatus();
        // Other accounts this phrase already used (MetaMask's account 2, 3…) are found in the
        // background, so a slow network does not hold up opening the wallet.
        discoverAccounts().then(
          (r) => {
            if (r.added.length > 0) toast(t('account.found', { count: r.added.length }));
            else if (!r.complete) toast(t('account.searchIncomplete'));
          },
          () => undefined, // e.g. the demo wallet is still locked
        );
      } else {
        const draft = await client.createWallet({ password });
        onboardingSecrets.setDraft(draft);
        onboardingSecrets.setPassword(password);
        setPassword('');
        setConfirm('');
        navigation.navigate('Backup');
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen back footer={<Button label={t('common.next')} onPress={submit} disabled={!canSubmit} loading={busy} />}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <ScreenTitle title={t('password.title')} subtitle={t('password.subtitle')} />
        <View style={styles.fields}>
          <TextField
            label={t('password.label')}
            placeholder={t('password.placeholder')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="newPassword"
            autoComplete="new-password"
            returnKeyType="next"
            onSubmitEditing={() => confirmRef.current?.focus()}
            message={passwordMessage}
          />
          <TextField
            ref={confirmRef}
            label={t('password.confirmLabel')}
            placeholder={t('password.confirmPlaceholder')}
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="newPassword"
            autoComplete="new-password"
            returnKeyType="done"
            onSubmitEditing={submit}
            message={confirmMessage}
          />
        </View>
        <AppText variant="caption" color={colors.textSecondary}>
          {t(isImport ? 'password.noteImport' : 'password.note')}
        </AppText>
        {demo ? (
          <AppText variant="caption" color={colors.warning}>
            {t('password.demoNote', { password: demo.password })}
          </AppText>
        ) : null}
        {error ? (
          <AppText variant="caption" color={colors.danger} accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 36, paddingBottom: 24 },
  fields: { gap: 28 },
});
