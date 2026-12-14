import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { SendDraft } from '@mustree/wallet-core';

/**
 * Params never carry secrets (password, words). Those stay in onboardingSecrets, in memory.
 */
export type RootStackParamList = {
  Loading: undefined;
  // No wallet yet
  Welcome: undefined;
  CreatePassword: undefined;
  Backup: undefined;
  Quiz: undefined;
  ImportWords: { replace?: boolean } | undefined;
  ImportPassword: { replace?: boolean } | undefined;
  // Locked
  Unlock: undefined;
  Forgot: undefined;
  // Unlocked
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Receive: undefined;
  AddToken: undefined;
  /** `to` and `scanId` come back from ScanQr: a new scanId fills the field even with the same address. */
  SendTo: { tokenId?: string; to?: string; scanId?: number } | undefined;
  ScanQr: { tokenId?: string } | undefined;
  SendAmount: { to: string; tokenId?: string };
  SendReview: { draft: SendDraft };
  SendResult: { txId: string };
  Reveal: undefined;
  Reset: undefined;
};

export type TabParamList = {
  Home: undefined;
  Activity: undefined;
  Settings: undefined;
};

export type RootScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, T>;

export type TabScreenProps<T extends keyof TabParamList> = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, T>,
  NativeStackScreenProps<RootStackParamList>
>;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootStackParamList {}
  }
}
