import { useState } from 'react';
import { DecisionBar } from '@/components/review/decision-bar';
import { TransactionReviewBody } from '@/components/review/transaction-review';
import { Screen, ScreenHeader } from '@/components/screen';
import { EmptyState, ErrorState, errorText, FormError, LoadingState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ClipboardPaste } from 'lucide-react';
import { useI18n } from '@/i18n';
import { formatAmount } from '@/lib/format';
import { usePlatform } from '@/platform/context';
import { accountName } from '@/lib/names';
import { useAsync } from '@/lib/use-async';
import { useRouter } from '@/router';
import { useWalletClient } from '@/wallet/context';
import { isAddressShape, isAmountShape, type Account, type Network, type Portfolio, type SendDraft, type TransactionReview } from '@mustree/wallet-core';

/** Send flow: form -> review (same layout as site requests) -> result screen. */
export function SendScreen() {
  const client = useWalletClient();
  const data = useAsync(async () => {
    const [accounts, networks] = await Promise.all([client.getAccounts(), client.getNetworks()]);
    const account = accounts.selected;
    const network = networks.selected;
    const portfolio = await client.getPortfolio(account.id, network.chainId);
    return { account, network, portfolio };
  }, [client]);
  const { m } = useI18n();
  const { navigate } = useRouter();

  if (data.status !== 'success') {
    return (
      <Screen header={<ScreenHeader title={m.send.title} onBack={() => navigate('/home')} />}>
        {data.status === 'loading' ? <LoadingState /> : <ErrorState error={data.error} onRetry={data.reload} />}
      </Screen>
    );
  }
  return <SendFlow {...data.data} />;
}

function SendFlow({ account, network, portfolio }: { account: Account; network: Network; portfolio: Portfolio }) {
  const { m, lang } = useI18n();
  const client = useWalletClient();
  const { navigate } = useRouter();
  const [tokenId, setTokenId] = useState(portfolio.tokens[0]?.id ?? '');
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [touched, setTouched] = useState(false);
  const [review, setReview] = useState<{ draft: SendDraft; review: TransactionReview } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const platform = usePlatform();
  const [pasteError, setPasteError] = useState<string | null>(null);

  const pasteAddress = async () => {
    setPasteError(null);
    let text: string;
    try {
      text = await platform.readText();
    } catch {
      setPasteError(m.common.pasteFailed);
      return;
    }
    // Only an address goes into the field: the clipboard could hold anything, even a recovery phrase.
    if (isAddressShape(text)) setTo(text);
    else setPasteError(m.common.pasteNotAddress);
  };

  const token = portfolio.tokens.find((t) => t.id === tokenId);
  const addressError = touched && !isAddressShape(to.trim()) ? m.send.invalidAddress : null;
  const amountError = touched && !isAmountShape(amount) ? m.send.invalidAmount : null;
  const subtitle = `${accountName(m, account)} · ${network.name}`;

  if (portfolio.tokens.length === 0) {
    return (
      <Screen header={<ScreenHeader title={m.send.title} subtitle={subtitle} onBack={() => navigate('/home')} />}>
        <EmptyState title={m.send.noAssets} />
      </Screen>
    );
  }

  const goReview = async () => {
    setTouched(true);
    setError(null);
    if (!isAddressShape(to.trim()) || !isAmountShape(amount)) return;
    const draft: SendDraft = { accountId: account.id, chainId: network.chainId, tokenId, to: to.trim(), amount: amount.trim() };
    setBusy(true);
    try {
      setReview({ draft, review: await client.reviewSend(draft) });
    } catch (err) {
      setError(errorText(m, err));
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!review) return;
    setBusy(true);
    setError(null);
    try {
      const { txId } = await client.submitSend(review.draft);
      navigate(`/send/result/${encodeURIComponent(txId)}`, { replace: true });
    } catch (err) {
      setError(errorText(m, err));
      setBusy(false);
    }
  };

  if (review) {
    return (
      <Screen
        header={<ScreenHeader title={m.send.confirmTitle} subtitle={subtitle} onBack={() => setReview(null)} />}
        footer={
          <div className="space-y-2">
            <FormError>{error}</FormError>
            <DecisionBar
              warnings={review.review.warnings}
              onReject={() => setReview(null)}
              onApprove={submit}
              rejectLabel={m.common.cancel}
              approveLabel={m.send.submit}
              busy={busy}
            />
          </div>
        }
      >
        <TransactionReviewBody review={review.review} />
      </Screen>
    );
  }

  return (
    <Screen
      header={<ScreenHeader title={m.send.title} subtitle={subtitle} onBack={() => navigate('/home')} />}
      footer={
        <Button className="w-full" onClick={goReview} disabled={busy} data-testid="send-review">
          {m.send.review}
        </Button>
      }
    >
      <div className="flex flex-col gap-4 pt-1">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="send-token">{m.send.asset}</Label>
          <select
            id="send-token"
            value={tokenId}
            onChange={(e) => setTokenId(e.target.value)}
            className="h-10 rounded-md border border-input bg-card px-3 text-sm focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
          >
            {portfolio.tokens.map((t) => (
              <option key={t.id} value={t.id}>
                {t.symbol} — {formatAmount(t.balance, lang)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="send-to">{m.send.to}</Label>
          <div className="flex gap-2">
            <Input
              id="send-to"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPasteError(null);
              }}
              placeholder={m.send.toPlaceholder}
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              className="font-mono text-[13px]"
              aria-invalid={Boolean(addressError)}
              data-testid="send-to"
            />
            <Button variant="outline" onClick={pasteAddress} className="shrink-0" data-testid="send-paste">
              <ClipboardPaste /> {m.common.paste}
            </Button>
          </div>
          <FormError>{pasteError ?? addressError}</FormError>
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="send-amount">{m.send.amount}</Label>
            {token && (
              <span className="text-xs text-muted-foreground">
                {m.send.available(`${formatAmount(token.balance, lang)} ${token.symbol}`)}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <Input
              id="send-amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(',', '.'))}
              inputMode="decimal"
              placeholder="0.0"
              autoComplete="off"
              aria-invalid={Boolean(amountError)}
              data-testid="send-amount"
            />
            <Button variant="outline" onClick={() => token && setAmount(token.balance)}>
              {m.send.max}
            </Button>
          </div>
          <FormError>{amountError}</FormError>
        </div>
        <FormError>{error}</FormError>
      </div>
    </Screen>
  );
}
