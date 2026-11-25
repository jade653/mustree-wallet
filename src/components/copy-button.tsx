import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { usePlatform } from '@/platform/context';
import { Button } from './ui/button';

export function CopyButton({ text, label, compact = false }: { text: string; label?: string; compact?: boolean }) {
  const { m } = useI18n();
  const platform = usePlatform();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  const onCopy = () => {
    platform.copyText(text).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  };

  if (compact) {
    return (
      <Button variant="ghost" size="icon-sm" onClick={onCopy} aria-label={copied ? m.common.copied : (label ?? m.common.copy)}>
        {copied ? <Check className="text-success" /> : <Copy />}
      </Button>
    );
  }
  return (
    <Button variant="outline" onClick={onCopy} aria-live="polite">
      {copied ? <Check className="text-success" /> : <Copy />}
      {copied ? m.common.copied : (label ?? m.common.copy)}
    </Button>
  );
}
