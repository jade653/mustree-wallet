import { ClipboardPaste, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { FullAddress } from '@/components/address';
import { TokenAvatar } from '@/components/avatar';
import { Notice } from '@/components/notice';
import { Screen, ScreenHeader } from '@/components/screen';
import { ErrorState, errorText, FormError, LoadingState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import { formatAmount } from '@/lib/format';
import { useAsync } from '@/lib/use-async';
import { usePlatform } from '@/platform/context';
import { useRouter } from '@/router';
import { useWalletClient } from '@/wallet/context';
import { isAddressShape, type Account, type Network, type TokenInfo } from '@mustree/wallet-core';

/** Add an ERC-20 token by contract address: find (read on-chain) -> check -> add. Also lists added tokens. */
export function AddTokenScreen() {
  const client = useWalletClient();
  const { m } = useI18n();
  const { navigate } = useRouter();
  const data = useAsync(async () => {
    const [accounts, networks] = await Promise.all([client.getAccounts(), client.getNetworks()]);
    return { account: accounts.selected, network: networks.selected };
  }, [client]);

  if (data.status !== 'success') {
    return (
      <Screen header={<ScreenHeader title={m.tokens.title} onBack={() => navigate('/home')} />}>
        {data.status === 'loading' ? <LoadingState /> : <ErrorState error={data.error} onRetry={data.reload} />}
      </Screen>
    );
  }
  return <AddTokenForm {...data.data} />;
}

function AddTokenForm({ account, network }: { account: Account; network: Network }) {
  const { m, lang } = useI18n();
  const client = useWalletClient();
  const platform = usePlatform();
  const { navigate } = useRouter();
  const t = m.tokens;

  const [contract, setContract] = useState('');
  const [found, setFound] = useState<TokenInfo | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const custom = useAsync(() => client.getCustomTokens(network.chainId), [client, network.chainId]);
  // Only used to warn about look-alike symbols; the screen works without it.
  const portfolio = useAsync(
    () => client.getPortfolio(account.id, network.chainId),
    [client, account.id, network.chainId],
  );
  const listedSymbols = new Set([
    network.nativeSymbol.toLowerCase(),
    ...(portfolio.status === 'success' ? portfolio.data.tokens.map((x) => x.symbol.toLowerCase()) : []),
  ]);

  const changeContract = (value: string) => {
    setContract(value);
    setFound(null);
    setFieldError(null);
    setError(null);
  };

  const paste = async () => {
    try {
      const text = await platform.readText();
      if (isAddressShape(text)) changeContract(text);
      else setFieldError(m.common.pasteNotAddress);
    } catch {
      setFieldError(m.common.pasteFailed);
    }
  };

  const find = async (e?: FormEvent) => {
    e?.preventDefault();
    const address = contract.trim();
    if (!isAddressShape(address)) {
      setFieldError(t.invalidAddress);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setFound(await client.lookupToken(account.id, network.chainId, address));
    } catch (err) {
      setError(errorText(m, err));
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    if (!found) return;
    setBusy(true);
    setError(null);
    try {
      await client.addToken(network.chainId, found.contract);
      navigate('/home', { replace: true });
    } catch (err) {
      setError(errorText(m, err));
      setBusy(false);
    }
  };

  const remove = async (address: string) => {
    setError(null);
    try {
      await client.removeToken(network.chainId, address);
      custom.reload();
    } catch (err) {
      setError(errorText(m, err));
    }
  };

  return (
    <Screen
      header={<ScreenHeader title={t.title} subtitle={network.name} onBack={() => navigate('/home')} />}
      footer={
        found ? (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setFound(null)} disabled={busy}>
              {m.common.cancel}
            </Button>
            <Button onClick={add} disabled={busy} data-testid="token-add">
              {t.add}
            </Button>
          </div>
        ) : (
          <Button className="w-full" onClick={() => find()} disabled={busy} data-testid="token-find">
            {t.find}
          </Button>
        )
      }
    >
      <form onSubmit={find} className="flex flex-col gap-4 pt-1">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="token-contract">{t.contract}</Label>
          <div className="flex gap-2">
            <Input
              id="token-contract"
              value={contract}
              onChange={(e) => changeContract(e.target.value)}
              placeholder={t.contractPlaceholder}
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              className="font-mono text-[13px]"
              aria-invalid={Boolean(fieldError)}
              data-testid="token-contract"
            />
            <Button type="button" variant="outline" onClick={paste} className="shrink-0">
              <ClipboardPaste /> {m.common.paste}
            </Button>
          </div>
          {fieldError ? (
            <FormError>{fieldError}</FormError>
          ) : (
            <p className="text-xs text-muted-foreground">{t.networkNote(network.name)}</p>
          )}
        </div>

        {found && (
          <section className="flex flex-col gap-3 rounded-xl border bg-card p-3" data-testid="token-found">
            <p className="text-xs text-muted-foreground">{t.found}</p>
            <div className="flex items-center gap-3">
              <TokenAvatar symbol={found.symbol} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{found.symbol}</p>
                <p className="truncate text-xs text-muted-foreground">{found.name}</p>
              </div>
            </div>
            <FullAddress address={found.contract} />
            <dl className="grid grid-cols-2 gap-y-1 text-sm">
              <dt className="text-muted-foreground">{t.decimals}</dt>
              <dd className="text-right">{found.decimals}</dd>
              <dt className="text-muted-foreground">{t.balance}</dt>
              <dd className="text-right">
                {formatAmount(found.balance, lang)} {found.symbol}
              </dd>
            </dl>
          </section>
        )}
        {found && listedSymbols.has(found.symbol.toLowerCase()) && (
          <Notice tone="danger">{t.sameSymbol(found.symbol)}</Notice>
        )}
        {found && <Notice tone="caution">{t.trustWarning}</Notice>}
        <FormError>{error}</FormError>
      </form>

      <section className="mt-6 flex flex-col gap-1">
        <h2 className="text-sm font-semibold">{t.added}</h2>
        {custom.status === 'error' && <ErrorState error={custom.error} onRetry={custom.reload} />}
        {custom.status === 'success' && custom.data.length === 0 && (
          <p className="text-xs text-muted-foreground">{t.noneAdded}</p>
        )}
        {custom.status === 'success' && custom.data.length > 0 && (
          <>
            <ul className="divide-y" data-testid="custom-tokens">
              {custom.data.map((token) => (
                <li key={token.contract} className="flex items-center gap-3 py-2">
                  <TokenAvatar symbol={token.symbol} className="size-8" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{token.symbol}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground" translate="no">
                      {token.contract}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => remove(token.contract)}
                    aria-label={t.remove(token.symbol)}
                    title={t.remove(token.symbol)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">{t.removeHint}</p>
          </>
        )}
      </section>
    </Screen>
  );
}
