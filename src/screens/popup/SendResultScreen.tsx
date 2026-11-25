import { CircleCheck, CircleX, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Screen, ScreenHeader } from '@/components/screen';
import { ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useRouter } from '@/router';
import { useWalletClient } from '@/wallet/context';
import type { TxStatus } from '@/wallet/types';

const POLL_MS = 1000;

export function SendResultScreen({ txId }: { txId: string }) {
  const { m } = useI18n();
  const client = useWalletClient();
  const { navigate } = useRouter();
  const [status, setStatus] = useState<TxStatus>({ state: 'pending' });
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const next = await client.getTransactionStatus(txId);
        if (stopped) return;
        setStatus(next);
        if (next.state === 'pending') timer = setTimeout(poll, POLL_MS);
      } catch (err) {
        if (!stopped) setError(err);
      }
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [client, txId]);

  const view =
    status.state === 'pending'
      ? {
          icon: <Loader2 className="size-10 animate-spin text-primary" aria-hidden />,
          title: m.send.result.pendingTitle,
          desc: m.send.result.pendingDesc,
        }
      : status.state === 'success'
        ? {
            icon: <CircleCheck className="size-10 text-success" aria-hidden />,
            title: m.send.result.successTitle,
            desc: m.send.result.successDesc,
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
        <Button className="w-full" variant={status.state === 'pending' ? 'outline' : 'default'} onClick={() => navigate('/home')}>
          {m.common.goHome}
        </Button>
      }
    >
      {error ? (
        <ErrorState error={error} />
      ) : (
        <div className="flex flex-col items-center gap-3 pt-12 text-center" role="status" data-testid={`send-${status.state}`}>
          {view.icon}
          <h2 className="text-lg font-semibold">{view.title}</h2>
          <p className="text-sm text-muted-foreground">{view.desc}</p>
          <p className="mt-4 text-xs text-muted-foreground">
            {m.send.result.txId}: <code className="font-mono">{txId}</code>
          </p>
        </div>
      )}
    </Screen>
  );
}
