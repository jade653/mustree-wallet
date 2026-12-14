import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View } from 'react-native';

import { ActivityScreen } from '../screens/main/ActivityScreen';
import { HomeScreen } from '../screens/main/HomeScreen';
import { SettingsScreen } from '../screens/main/SettingsScreen';
import { BackupScreen } from '../screens/onboarding/BackupScreen';
import { ForgotScreen } from '../screens/onboarding/ForgotScreen';
import { ImportWordsScreen } from '../screens/onboarding/ImportWordsScreen';
import { PasswordSetupScreen } from '../screens/onboarding/PasswordSetupScreen';
import { QuizScreen } from '../screens/onboarding/QuizScreen';
import { UnlockScreen } from '../screens/onboarding/UnlockScreen';
import { WelcomeScreen } from '../screens/onboarding/WelcomeScreen';
import { AddTokenScreen } from '../screens/send/AddTokenScreen';
import { ReceiveScreen } from '../screens/send/ReceiveScreen';
import { SendAmountScreen } from '../screens/send/SendAmountScreen';
import { SendResultScreen } from '../screens/send/SendResultScreen';
import { SendReviewScreen } from '../screens/send/SendReviewScreen';
import { ScanQrScreen } from '../screens/send/ScanQrScreen';
import { SendToScreen } from '../screens/send/SendToScreen';
import { ResetScreen } from '../screens/settings/ResetScreen';
import { RevealScreen } from '../screens/settings/RevealScreen';
import { colors } from '../theme';
import { useWallet } from '../wallet/WalletProvider';
import { TabBar } from './TabBar';
import type { RootStackParamList, TabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function Tabs() {
  return (
    <Tab.Navigator tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Activity" component={ActivityScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

function Loading() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={colors.primarySoft} />
    </View>
  );
}

/**
 * Which screens exist depends on the wallet status: no wallet -> onboarding, locked -> unlock,
 * unlocked -> the app. Changing status (unlock, lock, reset) swaps the whole set, so a locked
 * wallet can never show a wallet screen.
 */
export function RootNavigator() {
  const { status } = useWallet();
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
      {status === null ? (
        <Stack.Screen name="Loading" component={Loading} />
      ) : !status.hasWallet ? (
        <Stack.Group>
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="CreatePassword" component={PasswordSetupScreen} />
          <Stack.Screen name="Backup" component={BackupScreen} options={{ gestureEnabled: false }} />
          <Stack.Screen name="Quiz" component={QuizScreen} />
          <Stack.Screen name="ImportWords" component={ImportWordsScreen} />
          <Stack.Screen name="ImportPassword" component={PasswordSetupScreen} />
        </Stack.Group>
      ) : status.locked ? (
        <Stack.Group screenOptions={{ animation: 'fade' }}>
          <Stack.Screen name="Unlock" component={UnlockScreen} />
          <Stack.Screen name="Forgot" component={ForgotScreen} options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="ImportWords" component={ImportWordsScreen} options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="ImportPassword" component={PasswordSetupScreen} options={{ animation: 'slide_from_right' }} />
        </Stack.Group>
      ) : (
        <Stack.Group>
          <Stack.Screen name="Tabs" component={Tabs} options={{ animation: 'fade' }} />
          <Stack.Screen name="Receive" component={ReceiveScreen} />
          <Stack.Screen name="AddToken" component={AddTokenScreen} />
          <Stack.Screen name="SendTo" component={SendToScreen} />
          <Stack.Screen name="ScanQr" component={ScanQrScreen} options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="SendAmount" component={SendAmountScreen} />
          <Stack.Screen name="SendReview" component={SendReviewScreen} />
          <Stack.Screen name="SendResult" component={SendResultScreen} options={{ gestureEnabled: false }} />
          <Stack.Screen name="Reveal" component={RevealScreen} />
          <Stack.Screen name="Reset" component={ResetScreen} />
        </Stack.Group>
      )}
    </Stack.Navigator>
  );
}
