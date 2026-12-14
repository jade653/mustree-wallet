import jsQR from 'jsqr';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useT } from '../../i18n';
import type { RootScreenProps } from '../../navigation/types';
import { ScanLayout, useScanAccept } from './ScanLayout';

/** Decode at most this wide: full camera frames are slow to scan and a QR needs far less. */
const MAX_SCAN_WIDTH = 720;

type CameraState = 'starting' | 'on' | 'denied' | 'unavailable';

/**
 * Browser: camera (getUserMedia) or a chosen image, decoded with jsQR. Same approach as
 * bazaar-payment's qr-scanner.js. Everything stays in the page: no frame or image leaves it.
 */
export function ScanQrScreen(props: RootScreenProps<'ScanQr'>) {
  const t = useT();
  const { accept, error, showError } = useScanAccept(props);
  const [camera, setCamera] = useState<CameraState>('starting');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const acceptRef = useRef(accept);
  acceptRef.current = accept;

  const decode = useCallback((source: CanvasImageSource, width: number, height: number): string | null => {
    if (!width || !height) return null;
    const scale = Math.min(1, MAX_SCAN_WIDTH / width);
    const c = (canvas.current ??= document.createElement('canvas'));
    c.width = Math.round(width * scale);
    c.height = Math.round(height * scale);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, c.width, c.height);
    const image = ctx.getImageData(0, 0, c.width, c.height);
    return jsQR(image.data, image.width, image.height, { inversionAttempts: 'attemptBoth' })?.data ?? null;
  }, []);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;

    const loop = () => {
      if (stopped) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2) {
        const data = decode(video, video.videoWidth, video.videoHeight);
        if (data && acceptRef.current(data)) return stop();
      }
      frame = requestAnimationFrame(loop);
    };
    const stop = () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setCamera('unavailable');
      try {
        const acquired = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } });
        // Closed while the browser was asking for permission: release the camera at once.
        if (stopped) return acquired.getTracks().forEach((track) => track.stop());
        stream = acquired;
        const video = videoRef.current;
        if (!video) return stop();
        video.srcObject = acquired;
        await video.play();
        if (stopped) return;
        setCamera('on');
        loop();
      } catch (e) {
        if (stopped) return;
        stop();
        setCamera(e instanceof DOMException && e.name === 'NotAllowedError' ? 'denied' : 'unavailable');
      }
    })();

    return stop;
  }, [decode]);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const data = decode(image, image.naturalWidth, image.naturalHeight);
      if (!data) return showError(t('scan.notAddress'));
      showError(null); // so the same wrong image shows its message again
      accept(data);
    } catch {
      showError(t('scan.imageFailed'));
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const message =
    error ??
    (camera === 'denied' ? t('scan.denied') : camera === 'unavailable' ? t('scan.noCamera') : t('scan.hint'));

  return (
    <>
      <ScanLayout
        camera={
          <video
            ref={videoRef}
            playsInline
            muted
            aria-hidden
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: camera === 'on' ? 'block' : 'none' }}
          />
        }
        message={message}
        error={error !== null || camera === 'denied' || camera === 'unavailable'}
        onImage={() => fileRef.current?.click()}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const input = e.currentTarget;
          void readFile(input.files?.[0]).finally(() => {
            input.value = '';
          });
        }}
      />
    </>
  );
}
