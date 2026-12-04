import { useMemo } from 'react';
import { encode } from 'uqr';

/** QR code rendered locally as SVG (uqr, MIT). Nothing is sent anywhere. */
export function QrCode({ value, label, size = 184 }: { value: string; label: string; size?: number }) {
  const { path, dim } = useMemo(() => {
    const qr = encode(value, { ecc: 'M', border: 2 });
    let d = '';
    qr.data.forEach((row, y) =>
      row.forEach((on, x) => {
        if (on) d += `M${x} ${y}h1v1h-1z`;
      }),
    );
    return { path: d, dim: qr.size };
  }, [value]);

  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${dim} ${dim}`}
      shapeRendering="crispEdges"
      className="rounded-md bg-white"
    >
      <path d={path} fill="#111" />
    </svg>
  );
}
