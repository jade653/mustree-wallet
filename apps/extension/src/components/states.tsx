import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useI18n, type Messages } from '@/i18n';
import { errorCodeOf } from '@mustree/wallet-core';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';

export function errorText(m: Messages, error: unknown): string {
  return m.errors[errorCodeOf(error)];
}

export function LoadingState({ label }: { label?: string }) {
  const { m } = useI18n();
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
      <Loader2 className="size-5 animate-spin" aria-hidden />
      <span>{label ?? m.common.loading}</span>
    </div>
  );
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  const { m } = useI18n();
  return (
    <div role="status" aria-label={m.common.loading} className="flex flex-col gap-2 py-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg p-2">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-3.5 w-14" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        {icon ?? <Inbox className="size-5" aria-hidden />}
      </div>
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { m } = useI18n();
  return (
    <div role="alert" className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <div className="flex size-10 items-center justify-center rounded-full bg-danger-soft text-danger-strong">
        <AlertCircle className="size-5" aria-hidden />
      </div>
      <p className="text-sm font-medium">{m.states.errorTitle}</p>
      <p className="text-xs text-muted-foreground">{errorText(m, error)}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
          {m.common.retry}
        </Button>
      )}
    </div>
  );
}

/** Inline error under a form. */
export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-danger-strong">
      {children}
    </p>
  );
}
