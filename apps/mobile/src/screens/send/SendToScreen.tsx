import { isAddressShape } from '@mustree/wallet-core';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { Button } from '../../components/Button';
import { Screen, ScreenTitle } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { useWalletData } from '../../wallet/WalletData';
import { PasteButton } from './PasteButton';

/**
 * Not in Figma: the amount screen shows "…에게" but no frame picks the recipient.
 * Same layout as the token address screen.
 */
export function SendToScreen({ navigation, route }: RootScreenProps<'SendTo'>) {
  const t = useT();
  const { account } = useWalletData();
  const [to, setTo] = useState('');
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
          right={<PasteButton onPaste={setTo} />}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 28, paddingBottom: 24 },
});
