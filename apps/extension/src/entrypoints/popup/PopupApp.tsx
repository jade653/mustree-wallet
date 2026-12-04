import type { ReactNode } from 'react';
import { LoadingState } from '@/components/states';
import { useAsync } from '@/lib/use-async';
import { Redirect, Routes, type RouteDef } from '@/router';
import { ApprovalScreen } from '@/screens/approval/ApprovalScreen';
import { DevScreen } from '@/screens/dev/DevScreen';
import { AddTokenScreen } from '@/screens/popup/AddTokenScreen';
import { HomeScreen } from '@/screens/popup/HomeScreen';
import { ReceiveScreen } from '@/screens/popup/ReceiveScreen';
import { SendResultScreen } from '@/screens/popup/SendResultScreen';
import { SendScreen } from '@/screens/popup/SendScreen';
import { RequireUnlocked, SessionProvider, useSession } from '@/screens/popup/session';
import { UnlockScreen } from '@/screens/popup/UnlockScreen';
import { WelcomeScreen } from '@/screens/popup/WelcomeScreen';
import {
  AddNetworkScreen,
  AutoLockScreen,
  ConnectedSitesScreen,
  LanguageScreen,
  LogoutScreen,
  NetworksScreen,
  RecoveryPhraseScreen,
  SettingsScreen,
} from '@/screens/settings/SettingsScreens';
import { useWalletClient } from '@/wallet/context';

const guarded = (node: ReactNode) => <RequireUnlocked>{node}</RequireUnlocked>;

const ROUTES: RouteDef[] = [
  { path: '/', render: () => <Start /> },
  { path: '/welcome', render: () => <WelcomeScreen /> },
  { path: '/unlock', render: () => <UnlockScreen /> },
  { path: '/dev', render: () => <DevScreen /> },
  { path: '/home', render: () => guarded(<HomeScreen />) },
  { path: '/receive', render: () => guarded(<ReceiveScreen />) },
  { path: '/tokens/add', render: () => guarded(<AddTokenScreen />) },
  { path: '/send', render: () => guarded(<SendScreen />) },
  { path: '/send/result/:txId', render: (p) => guarded(<SendResultScreen txId={p.txId ?? ''} />) },
  { path: '/approval', render: () => guarded(<ApprovalScreen />) },
  { path: '/settings', render: () => guarded(<SettingsScreen />) },
  { path: '/settings/sites', render: () => guarded(<ConnectedSitesScreen />) },
  { path: '/settings/networks', render: () => guarded(<NetworksScreen />) },
  { path: '/settings/networks/add', render: () => guarded(<AddNetworkScreen />) },
  { path: '/settings/auto-lock', render: () => guarded(<AutoLockScreen />) },
  { path: '/settings/language', render: () => guarded(<LanguageScreen />) },
  { path: '/settings/recovery', render: () => guarded(<RecoveryPhraseScreen />) },
  { path: '/settings/logout', render: () => guarded(<LogoutScreen />) },
];

export function PopupApp() {
  return (
    <SessionProvider>
      <Routes routes={ROUTES} fallback={<Redirect to="/" />} />
    </SessionProvider>
  );
}

/** Entry: decide where to go from the wallet status. Pending site requests come first. */
function Start() {
  const { status } = useSession();
  if (!status.hasWallet) return <Redirect to="/welcome" />;
  if (status.locked) return <Redirect to="/unlock" />;
  return <UnlockedStart />;
}

function UnlockedStart() {
  const client = useWalletClient();
  const pending = useAsync(() => client.getPendingRequests(), [client]);
  if (pending.status === 'loading') return <LoadingState />;
  return <Redirect to={pending.status === 'success' && pending.data.length > 0 ? '/approval' : '/home'} />;
}
