import { useCallback, useEffect, useState } from 'react';
import { Notice } from '@/components/notice';
import { Screen, ScreenHeader } from '@/components/screen';
import { EmptyState, ErrorState, errorText, LoadingState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { useI18n, type Messages } from '@/i18n';
import { accountName } from '@/lib/names';
import { useRouter } from '@/router';
import { useWalletClient } from '@/wallet/context';
import type { PendingRequest, RequestDecision } from '@mustree/wallet-core';
import { RequestView } from './request-views';

function titleFor(m: Messages, request: PendingRequest): string {
  switch (request.type) {
    case 'connect':
      return m.connect.title;
    case 'transaction':
      return m.review.titles.transaction;
    case 'permit':
      return m.review.titles.permit;
    case 'personalSign':
      return m.sign.titlePersonal;
    case 'typedData':
      return m.sign.titleTyped;
    case 'addChain':
      return m.chain.addTitle;
    case 'switchChain':
      return m.chain.switchTitle;
  }
}

function subtitleFor(m: Messages, request: PendingRequest): string | undefined {
  switch (request.type) {
    case 'transaction':
    case 'permit':
      return `${accountName(m, request.review.account)} · ${request.review.network.name}`;
    case 'personalSign':
      return accountName(m, request.account);
    case 'typedData':
      return `${accountName(m, request.account)} · ${request.network.name}`;
    default:
      return undefined;
  }
}

/**
 * Shows pending site requests one at a time, oldest first, with "Request i of N".
 * In the real wallet this screen opens in its own popup window when a site asks.
 */
export function ApprovalScreen() {
  const { m } = useI18n();
  const client = useWalletClient();
  const { navigate } = useRouter();
  const [list, setList] = useState<PendingRequest[] | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Total in this session, so the counter reads 2 of 3 after the first one is handled. */
  const [handled, setHandled] = useState(0);

  const load = useCallback(async () => {
    try {
      setList(await client.getPendingRequests());
      setLoadError(null);
    } catch (err) {
      setLoadError(err);
    }
  }, [client]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const decide = async (request: PendingRequest, decision: RequestDecision) => {
    setBusy(true);
    setError(null);
    try {
      await client.resolveRequest(request.id, decision);
      setToast(decision.approve ? m.review.approvedToast : m.review.rejectedToast);
      setHandled((h) => h + 1);
      await load();
    } catch (err) {
      setError(errorText(m, err));
    } finally {
      setBusy(false);
    }
  };

  const rejectAll = async (all: PendingRequest[]) => {
    setBusy(true);
    try {
      for (const r of all) await client.resolveRequest(r.id, { approve: false });
      setToast(m.review.rejectedToast);
      setHandled((h) => h + all.length);
      await load();
    } catch (err) {
      setError(errorText(m, err));
    } finally {
      setBusy(false);
    }
  };

  const toastView = toast && (
    <div role="status" className="pointer-events-none absolute inset-x-4 bottom-20 z-40 rounded-md bg-foreground px-3 py-2 text-center text-sm text-background shadow-lg">
      {toast}
    </div>
  );

  if (loadError) {
    return (
      <Screen header={<ScreenHeader title={m.review.titles.transaction} onBack={() => navigate('/home')} />}>
        <ErrorState error={loadError} onRetry={() => void load()} />
      </Screen>
    );
  }
  if (!list) {
    return (
      <Screen header={<ScreenHeader title={m.review.titles.transaction} onBack={() => navigate('/home')} />}>
        <LoadingState />
      </Screen>
    );
  }
  if (list.length === 0) {
    return (
      <div className="relative h-full">
        <Screen header={<ScreenHeader title={m.review.noRequestsTitle} onBack={() => navigate('/home')} />}>
          <EmptyState
            title={m.review.noRequestsTitle}
            description={m.review.noRequestsDesc}
            action={<Button onClick={() => navigate('/home')}>{m.common.goHome}</Button>}
          />
        </Screen>
        {toastView}
      </div>
    );
  }

  const [current] = list as [PendingRequest, ...PendingRequest[]];
  const total = handled + list.length;
  const position = handled + 1;

  return (
    <div className="relative h-full" data-testid={`approval-${current.type}`}>
      <Screen
        header={
          <>
            <ScreenHeader title={titleFor(m, current)} subtitle={subtitleFor(m, current)} />
            {total > 1 && (
              <div className="flex items-center justify-between border-y bg-muted px-4 py-1.5 text-xs">
                <span className="font-medium" data-testid="queue-position">
                  {m.review.queue(position, total)}
                </span>
                {list.length > 1 && (
                  <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => rejectAll(list)} disabled={busy}>
                    {m.review.rejectAll}
                  </Button>
                )}
              </div>
            )}
          </>
        }
        className="pt-2"
      >
        {error && (
          <Notice tone="danger" className="mb-2">
            {error}
          </Notice>
        )}
        <RequestView key={current.id} request={current} busy={busy} onDecide={(d) => decide(current, d)} />
      </Screen>
      {toastView}
    </div>
  );
}
