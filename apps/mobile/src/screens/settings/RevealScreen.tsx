import { errorCodeOf, type RecoveryPhraseReveal } from '@mustree/wallet-core';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { Button } from '../../components/Button';
import { Screen, ScreenTitle } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { Bullets, WordCard } from '../../components/WordCard';
import { useErrorText, useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { useWallet } from '../../wallet/WalletProvider';

/**
 * Not in Figma (settings links "12단어 다시 보기"). Asks for the password again, then shows
 * the words in the backup screen's card. The words live only in this screen's state.
 */
export function RevealScreen({ navigation }: RootScreenProps<'Reveal'>) {
  const t = useT();
  const errorText = useErrorText();
  const { client } = useWallet();
  const [password, setPassword] = useState('');
  const [phrase, setPhrase] = useState<RecoveryPhraseReveal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const show = async () => {
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      setPhrase(await client.revealRecoveryPhrase(password));
      setPassword('');
    } catch (err) {
      setError(errorCodeOf(err) === 'WRONG_PASSWORD' ? t('unlock.wrong') : errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (phrase) {
    const tips = [t('backup.tip1'), t('backup.tipCopy'), t('backup.tip2')];
    if (phrase.isDemo) tips.push(t('common.demoWords'));
    return (
      <Screen back footer={<Button label={t('reveal.close')} onPress={() => navigation.goBack()} />}>
        <ScrollView contentContainerStyle={styles.body}>
          <ScreenTitle title={t('reveal.shownTitle')} subtitle={t('backup.subtitle')} />
          <WordCard words={phrase.words} copyable />
          <Bullets items={tips} />
        </ScrollView>
      </Screen>
    );
  }

  return (
    <Screen back footer={<Button label={t('reveal.show')} onPress={show} disabled={!password} loading={busy} />}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <ScreenTitle title={t('reveal.title')} subtitle={t('reveal.subtitle')} />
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
          onSubmitEditing={show}
          message={error ? { text: error, tone: 'error' } : null}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 28, paddingBottom: 24 },
});
