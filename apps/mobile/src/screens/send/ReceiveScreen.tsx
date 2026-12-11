import * as Clipboard from 'expo-clipboard';
import { ScrollView, Share, StyleSheet, View } from 'react-native';

import { GroupedAddress } from '../../components/Address';
import { Button } from '../../components/Button';
import { QrCode } from '../../components/QrCode';
import { Screen, ScreenTitle } from '../../components/Screen';
import { useToast } from '../../components/Toast';
import { useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { colors } from '../../theme';
import { useWalletData } from '../../wallet/WalletData';

/** Figma "받기" (11:2). */
export function ReceiveScreen(_: RootScreenProps<'Receive'>) {
  const t = useT();
  const toast = useToast();
  const { account, network } = useWalletData();
  if (!account || !network) return <Screen back>{null}</Screen>;

  return (
    <Screen
      back
      footer={
        <>
          <Button variant="secondary" label={t('receive.share')} onPress={() => void Share.share({ message: account.address }).catch(() => {})} />
          <Button
            label={t('receive.copy')}
            onPress={async () => {
              await Clipboard.setStringAsync(account.address);
              toast(t('common.copied'));
            }}
          />
        </>
      }
    >
      <ScrollView contentContainerStyle={styles.body}>
        <ScreenTitle title={t('receive.title')} subtitle={t('receive.subtitle', { network: network.name })} />
        <View style={styles.card}>
          <View style={styles.qrBox}>
            <QrCode value={account.address} />
          </View>
          <GroupedAddress address={account.address} variant="bodyStrong" align="center" style={styles.address} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 28, paddingBottom: 24 },
  card: { paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center', gap: 20, borderRadius: 24, backgroundColor: colors.surface },
  qrBox: { width: 212, paddingTop: 14, paddingHorizontal: 14, paddingBottom: 18, alignItems: 'center', borderRadius: 18, backgroundColor: '#FFFFFF' },
  address: { width: 250, lineHeight: 27.2 },
});
