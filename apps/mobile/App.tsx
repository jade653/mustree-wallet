import { DarkTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useCallback } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FramedNotice, isFramed } from './src/components/FramedNotice';
import { InsecureNotice, isInsecure } from './src/components/InsecureNotice';
import { ToastProvider } from './src/components/Toast';
import { I18nProvider, useT } from './src/i18n';
import { RootNavigator } from './src/navigation/RootNavigator';
import { colors } from './src/theme';
import { RecentSendsProvider } from './src/wallet/RecentSends';
import { useAutoLock } from './src/wallet/useAutoLock';
import { useWalletData, WalletDataProvider } from './src/wallet/WalletData';
import { useWallet, WalletProvider } from './src/wallet/WalletProvider';

const theme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.bg,
    card: colors.bg,
    text: colors.text,
    border: colors.border,
    notification: colors.danger,
  },
};

/** In a browser the tab title stays the app name, not the current screen's route name. */
function Navigation() {
  const t = useT();
  return (
    <NavigationContainer theme={theme} documentTitle={{ formatter: () => t('welcome.title') }}>
      <RootNavigator />
    </NavigationContainer>
  );
}

function Shell() {
  const { client } = useWallet();
  const { bump } = useWalletData();
  const touched = useAutoLock();
  const onSettled = useCallback(() => bump(), [bump]);
  return (
    <I18nProvider client={client}>
      <RecentSendsProvider onSettled={onSettled}>
        <ToastProvider>
          <View style={{ flex: 1 }} onTouchStart={touched}>
            <Navigation />
          </View>
        </ToastProvider>
      </RecentSendsProvider>
    </I18nProvider>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    'Pretendard-Regular': require('./assets/fonts/Pretendard-Regular.otf'),
    'Pretendard-Medium': require('./assets/fonts/Pretendard-Medium.otf'),
    'Pretendard-SemiBold': require('./assets/fonts/Pretendard-SemiBold.otf'),
    'Pretendard-Bold': require('./assets/fonts/Pretendard-Bold.otf'),
  });
  if (isInsecure) return <InsecureNotice />;
  if (isFramed) return <FramedNotice />;
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <SafeAreaProvider style={{ backgroundColor: colors.bg }}>
      <StatusBar style="light" />
      <WalletProvider>
        <WalletDataProvider>
          <Shell />
        </WalletDataProvider>
      </WalletProvider>
    </SafeAreaProvider>
  );
}
