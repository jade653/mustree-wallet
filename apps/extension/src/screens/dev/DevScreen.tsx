import { FlaskConical } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Notice } from '@/components/notice';
import { Screen, ScreenHeader } from '@/components/screen';
import { errorText, LoadingState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useAsync } from '@/lib/use-async';
import { cn } from '@/lib/utils';
import { usePlatform } from '@/platform/context';
import { useRouter } from '@/router';
import { useDevControls, useWalletClient } from '@/wallet/context';
import type { MockRequestKind } from '@mustree/wallet-core/mock';
import { useSession } from '../popup/session';

const REQUIRED: MockRequestKind[] = [
  'nativeTransfer',
  'tokenApprovalLimited',
  'tokenApprovalUnlimited',
  'nftApprovalForAll',
  'permit',
  'undecodable',
  'loginMessage',
];
const EXTRA: MockRequestKind[] = ['connect', 'plainMessage', 'typedDataGeneric', 'addChain', 'switchChain'];
const BATCH: MockRequestKind[] = ['connect', 'tokenApprovalUnlimited', 'loginMessage'];
const LATENCIES = [0, 300, 3000];

const SHORTCUTS = [
  '/home',
  '/receive',
  '/send',
  '/tokens/add',
  '/approval',
  '/settings',
  '/settings/sites',
  '/settings/networks',
  '/settings/networks/add',
  '/settings/auto-lock',
  '/settings/language',
  '/settings/recovery',
  '/unlock',
  '/welcome',
];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4">
      <h2 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h2>
      {children}
    </section>
  );
}

/** Developer screen: opens mock requests and flips mock states. Not part of the real wallet. */
export function DevScreen() {
  const { m } = useI18n();
  const dev = useDevControls();
  const client = useWalletClient();
  const platform = usePlatform();
  const { status, refresh } = useSession();
  const { navigate } = useRouter();
  const state = useAsync(async () => (dev ? dev.getDevState() : null), [dev]);
  const [error, setError] = useState<string | null>(null);

  const back = () => navigate(status.hasWallet && !status.locked ? '/settings' : '/');

  if (!dev) {
    return (
      <Screen header={<ScreenHeader title={m.dev.title} onBack={back} />}>
        <Notice>{m.dev.unavailable}</Notice>
      </Screen>
    );
  }

  const run = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
      state.reload();
    } catch (err) {
      setError(errorText(m, err));
    }
  };

  const open = (kinds: MockRequestKind[]) =>
    run(async () => {
      await dev.enqueueBatch(kinds);
      navigate('/approval');
    });

  const toggle = (on: boolean) => (on ? m.dev.on : m.dev.off);
  const s = state.status === 'success' ? state.data : null;

  return (
    <Screen header={<ScreenHeader title={m.dev.title} onBack={back} right={<FlaskConical className="mr-2 size-4 text-caution-strong" aria-hidden />} />}>
      <Notice tone="caution">{m.dev.desc}</Notice>
      {!status.hasWallet && <Notice className="mt-2">{m.dev.needWallet}</Notice>}
      {error && (
        <Notice tone="danger" className="mt-2">
          {error}
        </Notice>
      )}

      <Group title={`${m.dev.requests} · ${m.dev.requiredGroup}`}>
        <div className="grid grid-cols-1 gap-1.5">
          {REQUIRED.map((kind) => (
            <Button key={kind} variant="outline" className="justify-start" onClick={() => open([kind])} disabled={!status.hasWallet} data-testid={`dev-${kind}`}>
              {m.dev.kinds[kind]}
            </Button>
          ))}
        </div>
      </Group>

      <Group title={m.dev.extraGroup}>
        <div className="grid grid-cols-1 gap-1.5">
          {EXTRA.map((kind) => (
            <Button key={kind} variant="outline" className="justify-start" onClick={() => open([kind])} disabled={!status.hasWallet} data-testid={`dev-${kind}`}>
              {m.dev.kinds[kind]}
            </Button>
          ))}
          <Button variant="secondary" onClick={() => open(BATCH)} disabled={!status.hasWallet} data-testid="dev-batch">
            {m.dev.batch}
          </Button>
          <Button variant="ghost" onClick={() => run(() => dev.clearRequests())}>
            {m.dev.clear} {s ? `(${m.dev.pending(s.pendingCount)})` : ''}
          </Button>
        </div>
      </Group>

      <Group title={m.dev.state}>
        {!s ? (
          <LoadingState />
        ) : (
          <div className="flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span>{m.dev.latency}</span>
              <div className="flex gap-1">
                {LATENCIES.map((ms) => (
                  <Button
                    key={ms}
                    size="sm"
                    variant={s.latencyMs === ms ? 'default' : 'outline'}
                    onClick={() => run(() => dev.setLatency(ms))}
                    data-testid={`dev-latency-${ms}`}
                  >
                    {ms}ms
                  </Button>
                ))}
              </div>
            </div>
            <ToggleRow label={m.dev.failLoads} value={toggle(s.failLoads)} on={s.failLoads} onClick={() => run(() => dev.setFailLoads(!s.failLoads))} testId="dev-fail-loads" />
            <ToggleRow label={m.dev.failNextSend} value={toggle(s.failNextSend)} on={s.failNextSend} onClick={() => run(() => dev.setFailNextSend(!s.failNextSend))} testId="dev-fail-send" />
            <Button
              variant="outline"
              onClick={() =>
                run(async () => {
                  await dev.resetState('freshWallet');
                  await refresh();
                })
              }
              data-testid="dev-reset-fresh"
            >
              {m.dev.resetFresh}
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                run(async () => {
                  await dev.resetState('noWallet');
                  await client.lock();
                  await refresh();
                })
              }
              data-testid="dev-reset-empty"
            >
              {m.dev.resetNoWallet}
            </Button>
            <Button variant="outline" onClick={() => run(() => platform.openOnboarding())}>
              {m.dev.openOnboarding}
            </Button>
          </div>
        )}
      </Group>

      <Group title={m.dev.routes}>
        <div className="flex flex-wrap gap-1">
          {SHORTCUTS.map((path) => (
            <Button key={path} size="sm" variant="ghost" className="font-mono text-xs" onClick={() => navigate(path)}>
              {path}
            </Button>
          ))}
        </div>
      </Group>
    </Screen>
  );
}

function ToggleRow({ label, value, on, onClick, testId }: { label: string; value: string; on: boolean; onClick: () => void; testId: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      data-testid={testId}
      className="flex items-center justify-between rounded-md border bg-card px-3 py-2 text-left hover:bg-accent"
    >
      <span>{label}</span>
      <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', on ? 'bg-danger-soft text-danger-strong' : 'bg-muted text-muted-foreground')}>
        {value}
      </span>
    </button>
  );
}
