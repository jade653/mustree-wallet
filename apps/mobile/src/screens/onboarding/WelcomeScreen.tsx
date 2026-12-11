import { StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { MustreeLogo } from '../../components/Logo';
import { Screen } from '../../components/Screen';
import { TextLink } from '../../components/TextLink';
import { useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { colors } from '../../theme';
import { onboardingSecrets } from '../../wallet/onboardingSecrets';

/** Figma "시작" (90:2). */
export function WelcomeScreen({ navigation }: RootScreenProps<'Welcome'>) {
  const t = useT();
  return (
    <Screen
      footerColumn
      footer={
        <>
          <Button
            fill={false}
            label={t('welcome.create')}
            onPress={() => {
              onboardingSecrets.clear();
              navigation.navigate('CreatePassword');
            }}
          />
          <TextLink
            label={t('welcome.import')}
            minHeight={52}
            onPress={() => {
              onboardingSecrets.clear();
              navigation.navigate('ImportWords');
            }}
          />
        </>
      }
    >
      <View style={styles.center}>
        <MustreeLogo />
        <View style={styles.text}>
          <AppText variant="title" align="center" accessibilityRole="header">
            {t('welcome.title')}
          </AppText>
          <AppText variant="body" align="center" color={colors.textSecondary}>
            {t('welcome.subtitle')}
          </AppText>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28 },
  text: { gap: 8, alignItems: 'center' },
});
