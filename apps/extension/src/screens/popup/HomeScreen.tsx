import { ArrowDownLeft, ArrowUpRight, Bell, Check, ChevronDown, CircleCheck, CircleX, Clock, Lock, Plus, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ShortAddress } from '@/components/address';
import { AccountAvatar, TokenAvatar } from '@/components/avatar';
import { CopyButton } from '@/components/copy-button';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/i18n';
import { formatAmount, formatFiat, formatRelative, shortAddress } from '@/lib/format';
import { accountName } from '@/lib/names';
import { useAsync } from '@/lib/use-async';
import { cn } from '@/lib/utils';
import { useRouter } from '@/router';
import { useWalletClient } from '@/wallet/context';
import type { AccountsState, ActivityItem, Network, NetworksState, TokenBalance } from '@mustree/wallet-core';
import { useSession } from './session';

/** The USD total only means something on a mainnet where at least one price is known. */
function showFiatTotal(isTestnet: boolean, tokens: TokenBalance[]): boolean {
  return !isTestnet && tokens.some((t) => t.fiatValue !== null);
}

export function HomeScreen() {
  const client = useWalletClient();
  const accounts = useAsync(() => client.getAccounts(), [client]);
  const networks = useAsync(() => client.getNetworks(), [client]);

  if (accounts.status === 'error') return <ErrorState error={accounts.error} onRetry={accounts.reload} />;
  if (networks.status === 'error') return <ErrorState error={networks.error} onRetry={networks.reload} />;
  if (accounts.status === 'loading' || networks.status === 'loading') return <HomeSkeleton />;

  return (
    <HomeContent
      accountsState={accounts.data}
      networksState={networks.data}
      onAccountsChanged={accounts.reload}
      onNetworksChanged={networks.reload}
    />
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-36" />
        <Skeleton className="h-8 w-24" />
      </div>
      <Skeleton className="h-32 w-full" />
      <ListSkeleton rows={4} />
    </div>
  );
}

function HomeContent({
  accountsState: loadedAccounts,
  networksState,
  onAccountsChanged,
  onNetworksChanged,
}: {
  accountsState: AccountsState;
  networksState: NetworksState;
  onAccountsChanged: () => void;
  onNetworksChanged: () => void;
}) {
  const { m, lang } = useI18n();
  const client = useWalletClient();
  const { refresh } = useSession();
  const { navigate } = useRouter();
  const [tab, setTab] = useState<'tokens' | 'activity'>('tokens');
  const [accountOpen, setAccountOpen] = useState(false);
  const [networkOpen, setNetworkOpen] = useState(false);
  // Updated in place after "add account", so the dialog stays open for the next one.
  const [accountsState, setAccountsState] = useState(loadedAccounts);
  useEffect(() => setAccountsState(loadedAccounts), [loadedAccounts]);

  const account = accountsState.selected;
  const network = networksState.selected;

  const portfolio = useAsync(() => client.getPortfolio(account.id, network.chainId), [client, account.id, network.chainId]);
  const activity = useAsync(() => client.getActivity(account.id, network.chainId), [client, account.id, network.chainId]);
  const pending = useAsync(() => client.getPendingRequests(), [client]);
  const pendingCount = pending.status === 'success' ? pending.data.length : 0;

  const lock = async () => {
    await client.lock();
    await refresh();
    navigate('/unlock', { replace: true });
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-1 px-3 pt-3 pb-2">
        <button
          type="button"
          onClick={() => setAccountOpen(true)}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={m.home.chooseAccount}
          data-testid="account-switcher"
        >
          <AccountAvatar address={account.address} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{accountName(m, account)}</span>
            <ShortAddress address={account.address} className="block text-xs whitespace-nowrap text-muted-foreground" />
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
        <CopyButton text={account.address} label={m.receive.copy} compact />
        <Button
          variant="outline"
          size="sm"
          onClick={() => setNetworkOpen(true)}
          aria-label={m.home.chooseNetwork}
          className="max-w-28 shrink-0"
          data-testid="network-switcher"
        >
          <span className="truncate">{network.name}</span>
          <ChevronDown aria-hidden />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={lock} aria-label={m.home.lock}>
          <Lock />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={() => navigate('/settings')} aria-label={m.home.settings}>
          <Settings />
        </Button>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {pendingCount > 0 && (
          <button
            type="button"
            onClick={() => navigate('/approval')}
            className="mb-3 flex w-full items-center gap-2 rounded-lg border border-caution-strong/30 bg-caution-soft px-3 py-2 text-left text-sm font-medium text-caution-strong"
            data-testid="pending-banner"
          >
            <Bell className="size-4" aria-hidden />
            {m.home.pendingRequests(pendingCount)}
          </button>
        )}

        <section className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">{m.home.totalBalance}</p>
            {network.isTestnet && <Badge variant="caution">{m.common.testnet}</Badge>}
          </div>
          {portfolio.status === 'loading' && <Skeleton className="mt-2 h-8 w-40" />}
          {portfolio.status === 'error' && <p className="mt-2 text-2xl font-semibold text-muted-foreground">—</p>}
          {portfolio.status === 'success' && (
            <>
              <p className="mt-1 text-2xl font-semibold" data-testid="total-balance">
                {showFiatTotal(network.isTestnet, portfolio.data.tokens)
                  ? formatFiat(portfolio.data.totalFiat, lang)
                  : `${formatAmount(portfolio.data.nativeBalance, lang)} ${portfolio.data.nativeSymbol}`}
              </p>
              {showFiatTotal(network.isTestnet, portfolio.data.tokens) && (
                <p className="text-xs text-muted-foreground">
                  {formatAmount(portfolio.data.nativeBalance, lang)} {portfolio.data.nativeSymbol}
                </p>
              )}
            </>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => navigate('/receive')} data-testid="go-receive">
              <ArrowDownLeft /> {m.home.receive}
            </Button>
            <Button onClick={() => navigate('/send')} data-testid="go-send">
              <ArrowUpRight /> {m.home.send}
            </Button>
          </div>
        </section>

        <div role="tablist" className="mt-4 grid grid-cols-2 rounded-lg bg-muted p-1 text-sm">
          {(['tokens', 'activity'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                'rounded-md py-1.5 font-medium text-muted-foreground',
                tab === t && 'bg-card text-foreground shadow-xs',
              )}
              data-testid={`tab-${t}`}
            >
              {t === 'tokens' ? m.home.tokens : m.home.activity}
            </button>
          ))}
        </div>

        <div role="tabpanel" className="mt-2">
          {tab === 'tokens' ? (
            portfolio.status === 'loading' ? (
              <ListSkeleton />
            ) : portfolio.status === 'error' ? (
              <ErrorState error={portfolio.error} onRetry={portfolio.reload} />
            ) : portfolio.data.tokens.length === 0 ? (
              <EmptyState title={m.home.emptyTokensTitle} description={m.home.emptyTokensDesc} />
            ) : (
              <ul className="divide-y">
                {portfolio.data.tokens.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-2.5">
                    <TokenAvatar symbol={t.symbol} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{t.symbol}</p>
                      <p className="truncate text-xs text-muted-foreground">{t.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">{formatAmount(t.balance, lang)}</p>
                      <p className="text-xs text-muted-foreground">{formatFiat(t.fiatValue, lang) ?? m.home.noPrice}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : activity.status === 'loading' ? (
            <ListSkeleton />
          ) : activity.status === 'error' ? (
            <ErrorState error={activity.error} onRetry={activity.reload} />
          ) : (
            <>
              {activity.data.receivedUnavailable && (
                <p className="mb-2 rounded-md border bg-muted/40 p-2 text-xs text-muted-foreground" role="status">
                  {m.home.receivedUnavailable}
                </p>
              )}
              {activity.data.items.length === 0 ? (
                <EmptyState title={m.home.emptyActivityTitle} description={m.home.emptyActivityDesc} />
              ) : (
                <ul className="divide-y">
                  {activity.data.items.map((item) => (
                    <ActivityRow key={item.id} item={item} />
                  ))}
                </ul>
              )}
            </>
          )}
          {tab === 'tokens' && (
            <Button
              variant="ghost"
              size="sm"
              className="mt-1 w-full text-muted-foreground"
              onClick={() => navigate('/tokens/add')}
              data-testid="go-add-token"
            >
              <Plus /> {m.home.addToken}
            </Button>
          )}
        </div>
      </main>

      <AccountDialog
        open={accountOpen}
        onOpenChange={setAccountOpen}
        state={accountsState}
        onSelect={async (id) => {
          await client.selectAccount(id);
          setAccountOpen(false);
          onAccountsChanged();
        }}
        onAdd={async () => {
          await client.addAccount(); // also selects it
          setAccountsState(await client.getAccounts());
        }}
      />
      <NetworkDialog
        open={networkOpen}
        onOpenChange={setNetworkOpen}
        state={networksState}
        onSelect={async (chainId) => {
          await client.selectNetwork(chainId);
          setNetworkOpen(false);
          onNetworksChanged();
        }}
      />
    </div>
  );
}

function ActivityRow({ item }: { item: ActivityItem }) {
  const { m, lang } = useI18n();
  const StatusIcon = item.status === 'pending' ? Clock : item.status === 'failed' ? CircleX : CircleCheck;
  const who =
    item.kind === 'receive'
      ? m.home.fromAddress(shortAddress(item.counterparty))
      : item.kind === 'send'
        ? m.home.toAddress(shortAddress(item.counterparty))
        : m.home.withAddress(shortAddress(item.counterparty));
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full bg-muted',
          item.kind === 'receive' && 'bg-success-soft text-success',
        )}
        aria-hidden
      >
        {item.kind === 'receive' ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{m.home.activityKind[item.kind]}</p>
        <p className="truncate text-xs text-muted-foreground">
          {who} · {formatRelative(item.timestamp, lang)}
        </p>
      </div>
      <div className="text-right">
        {item.amount && (
          <p className="text-sm font-medium">
            {item.kind === 'receive' ? '+' : item.kind === 'send' ? '−' : ''}
            {formatAmount(item.amount, lang)} {item.symbol}
          </p>
        )}
        <p
          className={cn(
            'flex items-center justify-end gap-1 text-xs',
            item.status === 'failed' ? 'text-danger-strong' : item.status === 'pending' ? 'text-caution-strong' : 'text-muted-foreground',
          )}
        >
          <StatusIcon className="size-3" aria-hidden />
          {m.home.activityStatus[item.status]}
        </p>
      </div>
    </li>
  );
}

function AccountDialog({
  open,
  onOpenChange,
  state,
  onSelect,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: AccountsState;
  onSelect: (id: string) => void;
  onAdd: () => Promise<void>;
}) {
  const { m } = useI18n();
  const [adding, setAdding] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={m.common.close}>
        <DialogHeader>
          <DialogTitle>{m.home.chooseAccount}</DialogTitle>
        </DialogHeader>
        <ul className="flex flex-col gap-1" data-testid="account-list">
          {state.accounts.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => onSelect(a.id)}
                className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <AccountAvatar address={a.address} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{accountName(m, a)}</span>
                  <ShortAddress address={a.address} className="block text-xs text-muted-foreground" />
                </span>
                {a.id === state.selected.id && <Check className="size-4 text-primary" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-muted-foreground"
          disabled={adding}
          onClick={() => {
            setAdding(true);
            onAdd()
              .catch(() => undefined) // e.g. auto-locked meanwhile; the lock screen takes over
              .finally(() => setAdding(false));
          }}
          data-testid="add-account"
        >
          <Plus /> {m.home.addAccount}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function NetworkDialog({
  open,
  onOpenChange,
  state,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: NetworksState;
  onSelect: (chainId: number) => void;
}) {
  const { m } = useI18n();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={m.common.close}>
        <DialogHeader>
          <DialogTitle>{m.home.chooseNetwork}</DialogTitle>
        </DialogHeader>
        <ul className="flex flex-col gap-1" data-testid="network-list">
          {state.networks.map((n: Network) => (
            <li key={n.chainId}>
              <button
                type="button"
                onClick={() => onSelect(n.chainId)}
                className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <TokenAvatar symbol={n.name} className="size-8" />
                <span className="min-w-0 flex-1 text-sm font-medium">{n.name}</span>
                {n.isTestnet && <Badge variant="caution">{m.common.testnet}</Badge>}
                {n.chainId === state.selected.chainId && <Check className="size-4 text-primary" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
