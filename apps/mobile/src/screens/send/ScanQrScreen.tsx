import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useEffect } from 'react';
import { Linking, StyleSheet } from 'react-native';

import { Button } from '../../components/Button';
import { useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { ScanLayout, useScanAccept } from './ScanLayout';

/**
 * Phone: scan the recipient's QR with expo-camera. The browser build uses ScanQrScreen.web.tsx
 * (jsQR), because expo-camera's web scanner loads its decoder from a CDN the page policy blocks.
 */
export function ScanQrScreen(props: RootScreenProps<'ScanQr'>) {
  const t = useT();
  const { accept, error } = useScanAccept(props);
  const [permission, requestPermission] = useCameraPermissions();

  // Ask once on open; after a "don't ask again" only the settings app can turn it on.
  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain && permission.status === 'undetermined') void requestPermission();
  }, [permission, requestPermission]);

  const granted = permission?.granted === true;
  const denied = permission !== null && !granted && permission.status !== 'undetermined';

  return (
    <ScanLayout
      camera={
        granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }: BarcodeScanningResult) => void accept(data)}
          />
        ) : null
      }
      message={denied ? t('scan.denied') : (error ?? t('scan.hint'))}
      error={denied || error !== null}
      extra={
        denied ? (
          <Button
            fill={false}
            variant="secondary"
            label={permission.canAskAgain ? t('scan.allow') : t('scan.openSettings')}
            onPress={() => void (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
          />
        ) : null
      }
    />
  );
}
