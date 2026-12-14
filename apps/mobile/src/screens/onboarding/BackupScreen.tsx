import { useEffect } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { Button } from '../../components/Button';
import { Screen, ScreenTitle } from '../../components/Screen';
import { Bullets, WordCard } from '../../components/WordCard';
import { useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { onboardingSecrets } from '../../wallet/onboardingSecrets';

/** Figma "12단어 백업" (87:2). Words come from the wallet's draft, held in memory only. */
export function BackupScreen({ navigation }: RootScreenProps<'Backup'>) {
  const t = useT();
  const draft = onboardingSecrets.getDraft();

  useEffect(() => {
    if (!draft) navigation.popToTop();
  }, [draft, navigation]);
  if (!draft) return null;

  const tips = [t('backup.tip1'), t('backup.tipCopy'), t('backup.tip2')];
  if (draft.isDemo) tips.push(t('common.demoWords'));

  return (
    <Screen
      back={() => {
        onboardingSecrets.clear();
        navigation.popToTop();
      }}
      footer={<Button label={t('backup.done')} onPress={() => navigation.navigate('Quiz')} />}
    >
      <ScrollView contentContainerStyle={styles.body}>
        <ScreenTitle title={t('backup.title')} subtitle={t('backup.subtitle')} />
        <WordCard words={draft.words} copyable />
        <Bullets items={tips} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 24, paddingBottom: 24 },
});
