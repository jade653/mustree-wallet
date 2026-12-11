import QRCode from 'qrcode';
import { useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';

/** QR code drawn as one SVG path, in the Figma QR color (#15122A) on the white box. */
export function QrCode({ value, size = 184, color = '#15122A' }: { value: string; size?: number; color?: string }) {
  const { path, count } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    let d = '';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (qr.modules.get(x, y)) d += `M${x} ${y}h1v1h-1z`;
      }
    }
    return { path: d, count: n };
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`} accessibilityLabel="QR">
      <Path d={path} fill={color} />
    </Svg>
  );
}
