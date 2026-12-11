import type { BackupChallenge } from '@mustree/wallet-core';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { CheckIcon } from '../../components/icons';
import { Screen, ScreenTitle } from '../../components/Screen';
import { useErrorText, useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { colors, radius } from '../../theme';
import { onboardingSecrets } from '../../wallet/onboardingSecrets';
import { useWallet } from '../../wallet/WalletProvider';

/** Figma "12단어 확인" (89:2): one question per step, "1/3" in the header. */
export function QuizScreen({ navigation }: RootScreenProps<'Quiz'>) {
  const t = useT();
  const errorText = useErrorText();
  const { client, refreshStatus } = useWallet();
  const draft = onboardingSecrets.getDraft();
  const [challenge, setChallenge] = useState<BackupChallenge | null>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!draft) {
      navigation.popToTop();
      return;
    }
    client
      .getBackupChallenge(draft.draftId)
      .then(setChallenge)
      .catch((err) => setError(errorText(err)));
  }, [client, draft, navigation, errorText]);

  const question = challenge?.questions[step];
  const total = challenge?.questions.length ?? 3;
  const selected = answers[step];

  const next = async () => {
    if (!challenge || !draft || !selected) return;
    if (step < total - 1) {
      setStep(step + 1);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ok = await client.verifyBackup(
        draft.draftId,
        challenge.questions.map((q, i) => ({ position: q.position, word: answers[i] ?? '' })),
      );
      if (!ok) {
        setError(t('quiz.wrong'));
        setAnswers([]);
        setStep(0);
        return;
      }
      await client.completeWalletCreation(draft.draftId);
      const password = onboardingSecrets.takePassword();
      onboardingSecrets.clear();
      // The real wallet is open once created. The demo one stays locked and only opens with
      // its demo password (the unlock screen shows it).
      if (password && (await client.getStatus()).locked) await client.unlock(password).catch(() => undefined);
      await refreshStatus();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      back={() => (step > 0 ? setStep(step - 1) : navigation.goBack())}
      headerRight={
        <AppText variant="meta" color={colors.textSecondary} style={styles.counter}>
          {`${step + 1}/${total}`}
        </AppText>
      }
      footer={<Button label={t('common.next')} onPress={next} disabled={!selected} loading={busy} />}
    >
      <ScrollView contentContainerStyle={styles.body}>
        <ScreenTitle title={t('quiz.title', { n: question?.position ?? '' })} subtitle={t('quiz.subtitle')} />
        {question ? (
          <View style={styles.options} accessibilityRole="radiogroup">
            {question.options.map((word) => {
              const isSelected = word === selected;
              return (
                <Pressable
                  key={word}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    const next = [...answers];
                    next[step] = word;
                    setAnswers(next);
                    setError(null);
                  }}
                  style={[styles.option, isSelected && styles.optionSelected]}
                >
                  <AppText variant="option">{word}</AppText>
                  {isSelected ? <CheckIcon /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : error ? null : (
          <ActivityIndicator color={colors.primarySoft} />
        )}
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
  body: { gap: 32, paddingBottom: 24 },
  counter: { paddingRight: 8 },
  options: { gap: 10 },
  option: {
    height: 60,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.button,
    backgroundColor: colors.surface,
  },
  optionSelected: { backgroundColor: colors.surfaceSelected, borderWidth: 2, borderColor: colors.primary, paddingHorizontal: 18 },
});
