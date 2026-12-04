import { Check, Copy, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { usePlatform } from '@/platform/context';
import { Button } from './ui/button';

type CopyState = 'idle' | 'copied' | 'failed';

export function CopyButton({ text, label, compact = false }: { text: string; label?: string; compact?: boolean }) {
  const { m } = useI18n();
  const platform = usePlatform();
  const [state, setState] = useState<CopyState>('idle');

  useEffect(() => {
    if (state === 'idle') return;
    const t = setTimeout(() => setState('idle'), 1500);
    return () => clearTimeout(t);
  }, [state]);

  const onCopy = () => {
    platform.copyText(text).then(
      () => setState('copied'),
      () => setState('failed'),
    );
  };

  const icon =
    state === 'copied' ? <Check className="text-success" /> : state === 'failed' ? <X className="text-destructive" /> : <Copy />;
  const caption =
    state === 'copied' ? m.common.copied : state === 'failed' ? m.common.copyFailed : (label ?? m.common.copy);

  if (compact) {
    return (
      <Button variant="ghost" size="icon-sm" onClick={onCopy} aria-label={caption} title={caption}>
        {icon}
      </Button>
    );
  }
  return (
    <Button variant="outline" onClick={onCopy} aria-live="polite">
      {icon}
      {caption}
    </Button>
  );
}
