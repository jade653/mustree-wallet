import { ScrollView, StyleSheet } from 'react-native';

import { Button } from '../../components/Button';
import { Screen, ScreenTitle } from '../../components/Screen';
import { useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';

/**
 * Not in Figma. The unlock screen links "비밀번호를 잊었어요", and the only way back is the
 * 12 words, so this explains that and opens the import screen in "replace" mode.
 */
export function ForgotScreen({ navigation }: RootScreenProps<'Forgot'>) {
  const t = useT();
  return (
    <Screen back footer={<Button label={t('forgot.cta')} onPress={() => navigation.navigate('ImportWords', { replace: true })} />}>
      <ScrollView contentContainerStyle={styles.body}>
        <ScreenTitle title={t('forgot.title')} subtitle={t('forgot.body')} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 28, paddingBottom: 24 },
});
