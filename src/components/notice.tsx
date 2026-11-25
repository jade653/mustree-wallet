import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type NoticeTone = 'info' | 'caution' | 'danger';

const TONE_CLASS: Record<NoticeTone, string> = {
  info: 'border-border bg-muted text-foreground',
  caution: 'border-caution-strong/30 bg-caution-soft text-caution-strong',
  danger: 'border-destructive/40 bg-danger-soft text-danger-strong',
};

const TONE_ICON: Record<NoticeTone, ReactNode> = {
  info: <Info className="size-4" aria-hidden />,
  caution: <AlertTriangle className="size-4" aria-hidden />,
  danger: <ShieldAlert className="size-4" aria-hidden />,
};

export function Notice({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: NoticeTone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex gap-2 rounded-md border p-3 text-sm', TONE_CLASS[tone], className)}>
      <span className="mt-0.5 shrink-0">{TONE_ICON[tone]}</span>
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'text-[13px] opacity-90')}>{children}</div>}
      </div>
    </div>
  );
}
