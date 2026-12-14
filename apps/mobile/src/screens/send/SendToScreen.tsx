import { isAddressShape } from '@mustree/wallet-core';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '../../components/Button';
import { Screen, ScreenTitle } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { ScanIcon } from '../../components/icons';
import { useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { colors } from '../../theme';
import { useWalletData } from '../../wallet/WalletData';
import { PasteButton } from './PasteButton';

/**
 * Not in Figma: the amount screen shows "…에게" but no frame picks the recipient.
 * Same layout as the token address screen. The QR button opens ScanQr, which brings the address back.
 */
export function SendToScreen({ navigation, route }: RootScreenProps<'SendTo'>) {
  const t = useT();
  const { account } = useWalletData();
  const [to, setTo] = useState(route.params?.to ?? '');
  const scanned = route.params?.to;
  const scanId = route.params?.scanId;

  // Back from ScanQr with an address: put it in the field.
  useEffect(() => {
    if (scanId !== undefined && scanned) setTo(scanned);
  }, [scanId, scanned]);
  const trimmed = to.trim();
  const shapeOk = isAddressShape(trimmed);
  const isSelf = shapeOk && account?.address.toLowerCase() === trimmed.toLowerCase();

  const message =
    to.length > 0 && !shapeOk
      ? { text: t('sendTo.invalid'), tone: 'error' as const }
      : isSelf
        ? { text: t('sendTo.self'), tone: 'error' as const }
        : null;

  const next = () => {
    if (!shapeOk || isSelf) return;
    navigation.navigate('SendAmount', { to: trimmed, tokenId: route.params?.tokenId });
  };

  return (
    <Screen back footer={<Button label={t('common.next')} onPress={next} disabled={!shapeOk || isSelf} />}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <ScreenTitle title={t('sendTo.title')} />
        <TextField
          label={t('sendTo.label')}
          placeholder="0x…"
          value={to}
          onChangeText={setTo}
          strong
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          returnKeyType="next"
          onSubmitEditing={next}
          message={message}
          right={
            <View style={styles.actions}>
              <PasteButton onPaste={setTo} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('sendTo.scan')}
                onPress={() => navigation.navigate('ScanQr', { tokenId: route.params?.tokenId })}
                style={({ pressed }) => [styles.scan, pressed && styles.pressed]}
              >
                <ScanIcon />
              </Pressable>
            </View>
          }
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 28, paddingBottom: 24 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  scan: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  pressed: { opacity: 0.8 },
});
