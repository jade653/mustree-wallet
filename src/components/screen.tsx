import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { Button } from './ui/button';

/** Popup screen frame: fixed header, scrolling body, optional sticky footer. */
export function Screen({
  header,
  footer,
  children,
  className,
}: {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="flex h-full flex-col">
      {header}
      <main className={cn('min-h-0 flex-1 overflow-y-auto px-4 pb-4', className)}>{children}</main>
      {footer && <footer className="border-t bg-card px-4 py-3">{footer}</footer>}
    </div>
  );
}

export function ScreenHeader({
  title,
  onBack,
  right,
  subtitle,
}: {
  title: ReactNode;
  onBack?: () => void;
  right?: ReactNode;
  subtitle?: ReactNode;
}) {
  const { m } = useI18n();
  return (
    <header className="flex min-h-14 items-center gap-1 px-2 py-2">
      {onBack ? (
        <Button variant="ghost" size="icon" onClick={onBack} aria-label={m.common.back}>
          <ArrowLeft />
        </Button>
      ) : (
        <span className="w-2" />
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-semibold">{title}</h1>
        {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}
