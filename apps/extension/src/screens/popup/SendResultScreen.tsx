import { CircleCheck, CircleX, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FullAddress } from '@/components/address';
import { Screen, ScreenHeader } from '@/components/screen';
import { ErrorState, errorText } from '@/components/states';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useRouter } from '@/router';
import { useDevControls, useWalletClient } from '@/wallet/context';
import type { TxStatus } from '@mustree/wallet-core';

const POLL_MS = 1000;
const RETRY_MS = 3000;

export function SendResultScreen({ txId }: { txId: string }) {
  const { m } = useI18n();
  const client = useWalletClient();
  const { navigate } = useRouter();
  const dev = useDevControls();
  const [status, setStatus] = useState<TxStatus | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const next = await client.getTransactionStatus(txId);
        if (stopped) return;
        setStatus(next);
        setError(null);
        if (next.state === 'pending') timer = setTimeout(poll, POLL_MS);
      } catch (err) {
        if (stopped) return;
        // One failed check must not end the page: keep what we know (the hash) and try again.
        setError(err);
        timer = setTimeout(poll, RETRY_MS);
      }
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [client, txId]);

  const hash = status?.hash ?? null;
  const view =
    !status || status.state === 'pending'
      ? {
          icon: <Loader2 className="size-10 animate-spin text-primary" aria-hidden />,
          title: m.send.result.pendingTitle,
          desc: m.send.result.pendingDesc,
        }
      : status.state === 'success'
        ? {
            icon: <CircleCheck className="size-10 text-success" aria-hidden />,
            title: m.send.result.successTitle,
            desc: dev ? m.send.result.successDescDemo : m.send.result.successDesc,
          }
        : {
            icon: <CircleX className="size-10 text-danger-strong" aria-hidden />,
            title: m.send.result.failedTitle,
            desc: m.send.result.failedReason[status.reason],
          };

  return (
    <Screen
      header={<ScreenHeader title={m.send.title} />}
      footer={
        <Button className="w-full" variant={!status || status.state === 'pending' ? 'outline' : 'default'} onClick={() => navigate('/home')}>
          {m.common.goHome}
        </Button>
      }
    >
      {error && !status ? (
        <ErrorState error={error} />
      ) : (
        <div className="flex flex-col items-center gap-3 pt-12 text-center" role="status" data-testid={`send-${status?.state ?? 'pending'}`}>
          {view.icon}
          <h2 className="text-lg font-semibold">{view.title}</h2>
          <p className="text-sm text-muted-foreground">{view.desc}</p>
          {error ? <p className="text-xs text-danger-strong">{errorText(m, error)}</p> : null}
          {hash ? (
            <div className="mt-4 w-full text-left">
              <p className="mb-1 text-xs text-muted-foreground">{m.send.result.txHash}</p>
              <FullAddress address={hash} className="rounded-md border bg-card p-2" />
            </div>
          ) : (
            <p className="mt-4 text-xs break-all text-muted-foreground">
              {m.send.result.txId}: <code className="font-mono">{txId}</code>
            </p>
          )}
        </div>
      )}
    </Screen>
  );
}
