import { parseRecipientQr } from '@mustree/wallet-core';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../components/AppText';
import { CloseIcon, ImageIcon, KeyboardIcon } from '../../components/icons';
import { useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { useWalletData } from '../../wallet/WalletData';

/**
 * What both scanners (camera on the phone, camera or image in the browser) do with a decoded QR:
 * read the address, refuse codes for another network, and hand the address back to SendTo.
 * Returns true when the code was taken, so the scanner can stop.
 */
export function useScanAccept({ navigation, route }: RootScreenProps<'ScanQr'>) {
  const t = useT();
  const { network } = useWalletData();
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);
  const lastRaw = useRef<string | null>(null);

  const accept = useCallback(
    (raw: string): boolean => {
      if (done.current) return true;
      const scanned = parseRecipientQr(raw);
      const problem = !scanned
        ? t('scan.notAddress')
        : network && scanned.chainId !== undefined && scanned.chainId !== network.chainId
          ? t('scan.wrongChain', { chainId: String(scanned.chainId), network: network.name })
          : null;
      if (!scanned || problem) {
        // The camera reports the same code many times a second: only update on a new one.
        if (raw !== lastRaw.current) {
          lastRaw.current = raw;
          setError(problem);
        }
        return false;
      }
      done.current = true;
      navigation.popTo('SendTo', { tokenId: route.params?.tokenId, to: scanned.address, scanId: Date.now() });
      return true;
    },
    [navigation, network, route.params?.tokenId, t],
  );

  /** Lets the same wrong code show its message again (e.g. the same image chosen twice). */
  const showError = useCallback((text: string | null) => {
    lastRaw.current = null;
    setError(text);
  }, []);

  return { accept, error, showError };
}

interface ScanLayoutProps {
  /** The camera preview, under the dimmed frame. Null while there is no camera. */
  camera: ReactNode;
  message: string;
  error?: boolean;
  /** Browser only: pick a screenshot or photo of a QR. */
  onImage?: () => void;
  /** Shown under the message, e.g. "allow camera". */
  extra?: ReactNode;
}

/** Full-screen scanner from bazaar-payment's transfer page: camera, square frame, close, image / manual entry. */
export function ScanLayout({ camera, message, error, onImage, extra }: ScanLayoutProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  return (
    <View style={styles.root}>
      <View style={StyleSheet.absoluteFill}>{camera}</View>
      <View style={styles.frameWrap} pointerEvents="none">
        <View style={styles.frame} />
      </View>

      <View style={[styles.bar, { paddingTop: Math.max(20, insets.top + 8) }]}>
        <AppText variant="bodyStrong" color="#FFFFFF" style={styles.barTitle}>
          {t('scan.title')}
        </AppText>
        <Pressable accessibilityRole="button" accessibilityLabel={t('scan.close')} onPress={() => navigation.goBack()} style={({ pressed }) => [styles.close, pressed && styles.pressed]} hitSlop={4}>
          <CloseIcon color="#24242B" />
        </Pressable>
      </View>

      <View style={styles.messageWrap} pointerEvents="box-none">
        <AppText variant="caption" align="center" color={error ? '#FFB3BA' : '#FFFFFF'} accessibilityLiveRegion="polite" role="status">
          {message}
        </AppText>
        {extra}
      </View>

      <View style={[styles.actions, { paddingBottom: Math.max(28, insets.bottom + 16) }]}>
        {onImage ? <RoundAction icon={<ImageIcon color="#24242B" />} label={t('scan.image')} onPress={onImage} /> : null}
        <RoundAction icon={<KeyboardIcon color="#24242B" />} label={t('scan.manual')} onPress={() => navigation.goBack()} />
      </View>
    </View>
  );
}

function RoundAction({ icon, label, onPress }: { icon: ReactNode; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <View style={styles.actionCircle}>{icon}</View>
      <AppText variant="small" weight={500} color="#FFFFFF">
        {label}
      </AppText>
    </Pressable>
  );
}

const FRAME = 260;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#09090C', overflow: 'hidden' },
  frameWrap: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  frame: {
    width: FRAME,
    height: FRAME,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    boxShadow: '0 0 0 2000px rgba(9, 9, 12, 0.55)',
  },
  bar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingBottom: 16 },
  barTitle: { flexShrink: 1 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  messageWrap: { position: 'absolute', left: 24, right: 24, top: '50%', marginTop: FRAME / 2 + 18, alignItems: 'center', gap: 14 },
  actions: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'center', gap: 48, paddingHorizontal: 20 },
  action: { alignItems: 'center', gap: 10, minWidth: 88 },
  actionCircle: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  pressed: { opacity: 0.8 },
});
