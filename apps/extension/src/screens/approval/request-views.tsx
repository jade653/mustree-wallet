import { ArrowDown, Check, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ShortAddress } from '@/components/address';
import { AccountAvatar } from '@/components/avatar';
import { Notice } from '@/components/notice';
import { DecisionBar } from '@/components/review/decision-bar';
import {
  ActionTextSection,
  NoteAssetSection,
  ReviewSection,
  SiteSection,
  TypedDataDetails,
  WarningsSection,
} from '@/components/review/sections';
import { TransactionReviewBody } from '@/components/review/transaction-review';
import { Checkbox } from '@/components/ui/checkbox';
import { FormError } from '@/components/states';
import { useI18n } from '@/i18n';
import { accountName } from '@/lib/names';
import type { Account, PendingRequest, RequestDecision } from '@mustree/wallet-core';

type Props<T extends PendingRequest['type']> = {
  request: Extract<PendingRequest, { type: T }>;
  busy: boolean;
  onDecide: (decision: RequestDecision) => void;
};

/** Sticky bottom bar inside the scrolling body: item 7 (reject / approve) is always visible. */
function StickyActions({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-0 -mx-4 -mb-4 mt-3 border-t bg-card px-4 py-3">{children}</div>;
}

function Body({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2.5">{children}</div>;
}

function AccountSection({ account }: { account: Account }) {
  const { m } = useI18n();
  return (
    <ReviewSection title={m.review.sections.account} testId="section-account">
      <div className="flex items-center gap-2">
        <AccountAvatar address={account.address} className="size-6" />
        <span className="text-sm font-medium">{accountName(m, account)}</span>
        <ShortAddress address={account.address} className="ml-auto text-xs text-muted-foreground" />
      </div>
    </ReviewSection>
  );
}

export function RequestView({
  request,
  busy,
  onDecide,
}: {
  request: PendingRequest;
  busy: boolean;
  onDecide: (decision: RequestDecision) => void;
}) {
  switch (request.type) {
    case 'connect':
      return <ConnectView request={request} busy={busy} onDecide={onDecide} />;
    case 'transaction':
      return <TransactionView request={request} busy={busy} onDecide={onDecide} />;
    case 'permit':
      return <PermitView request={request} busy={busy} onDecide={onDecide} />;
    case 'personalSign':
      return <PersonalSignView request={request} busy={busy} onDecide={onDecide} />;
    case 'typedData':
      return <TypedDataView request={request} busy={busy} onDecide={onDecide} />;
    case 'addChain':
      return <AddChainView request={request} busy={busy} onDecide={onDecide} />;
    case 'switchChain':
      return <SwitchChainView request={request} busy={busy} onDecide={onDecide} />;
  }
}

// ---------------------------------------------------------------------------

function ConnectView({ request, busy, onDecide }: Props<'connect'>) {
  const { m } = useI18n();
  const [selected, setSelected] = useState<string[]>(request.suggestedAccountIds);
  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <>
      <Body>
        <SiteSection site={request.site} />
        <ActionTextSection text={m.connect.action} />
        <ReviewSection title={m.connect.chooseAccounts} testId="section-accounts">
          <ul className="space-y-1">
            {request.accounts.map((a) => (
              <li key={a.id}>
                <label className="flex items-center gap-2 rounded-md p-1.5 hover:bg-accent">
                  <Checkbox checked={selected.includes(a.id)} onChange={() => toggle(a.id)} />
                  <AccountAvatar address={a.address} className="size-6" />
                  <span className="text-sm font-medium">{accountName(m, a)}</span>
                  <ShortAddress address={a.address} className="ml-auto text-xs text-muted-foreground" />
                </label>
              </li>
            ))}
          </ul>
          {selected.length === 0 && (
            <div className="mt-2">
              <FormError>{m.connect.selectAtLeastOne}</FormError>
            </div>
          )}
        </ReviewSection>
        <ReviewSection title={m.connect.willAllow}>
          <ul className="space-y-1.5 text-sm">
            {m.connect.allows.map((text) => (
              <li key={text} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                {text}
              </li>
            ))}
            <li className="flex gap-2">
              <X className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              {m.connect.wontAllow}
            </li>
          </ul>
        </ReviewSection>
      </Body>
      <StickyActions>
        <DecisionBar
          warnings={[]}
          onReject={() => onDecide({ approve: false })}
          onApprove={() => onDecide({ approve: true, accountIds: selected })}
          approveLabel={m.connect.connect}
          approveDisabled={selected.length === 0}
          busy={busy}
        />
      </StickyActions>
    </>
  );
}

function TransactionView({ request, busy, onDecide }: Props<'transaction'>) {
  return (
    <>
      <TransactionReviewBody review={request.review} />
      <StickyActions>
        <DecisionBar
          warnings={request.review.warnings}
          onReject={() => onDecide({ approve: false })}
          onApprove={() => onDecide({ approve: true })}
          busy={busy}
        />
      </StickyActions>
    </>
  );
}

/** Permit is a signature, but it is shown as what it really is: a token approval. */
function PermitView({ request, busy, onDecide }: Props<'permit'>) {
  const { m } = useI18n();
  return (
    <>
      <TransactionReviewBody
        review={request.review}
        actionNote={m.review.action.permitNote}
        extra={<TypedDataDetails data={request.typedData} collapsible />}
      />
      <StickyActions>
        <DecisionBar
          warnings={request.review.warnings}
          onReject={() => onDecide({ approve: false })}
          onApprove={() => onDecide({ approve: true })}
          approveLabel={m.sign.sign}
          busy={busy}
        />
      </StickyActions>
    </>
  );
}

function PersonalSignView({ request, busy, onDecide }: Props<'personalSign'>) {
  const { m } = useI18n();
  const action = request.login ? m.sign.loginAction(request.login.domain) : m.sign.messageAction;
  return (
    <>
      <Body>
        <SiteSection site={request.site} />
        <ActionTextSection
          text={action}
          note={request.login?.matchesOrigin ? m.sign.loginMatches : undefined}
        />
        <NoteAssetSection text={m.sign.noAssetMove} />
        <AccountSection account={request.account} />
        <ReviewSection title={m.review.sections.message} testId="section-message">
          <pre className="max-h-48 overflow-auto rounded bg-muted p-2 font-mono text-xs break-words whitespace-pre-wrap">
            {request.message.kind === 'text' ? request.message.text : request.message.hex}
          </pre>
        </ReviewSection>
        <WarningsSection warnings={request.warnings} />
      </Body>
      <StickyActions>
        <DecisionBar
          warnings={request.warnings}
          onReject={() => onDecide({ approve: false })}
          onApprove={() => onDecide({ approve: true })}
          approveLabel={m.sign.sign}
          busy={busy}
        />
      </StickyActions>
    </>
  );
}

function TypedDataView({ request, busy, onDecide }: Props<'typedData'>) {
  const { m } = useI18n();
  return (
    <>
      <Body>
        <SiteSection site={request.site} />
        <ActionTextSection text={m.sign.typedAction(request.typedData.primaryType)} />
        <NoteAssetSection text={m.sign.typedUnknownEffect} tone="caution" />
        <AccountSection account={request.account} />
        <TypedDataDetails data={request.typedData} />
        <WarningsSection warnings={request.warnings} />
      </Body>
      <StickyActions>
        <DecisionBar
          warnings={request.warnings}
          onReject={() => onDecide({ approve: false })}
          onApprove={() => onDecide({ approve: true })}
          approveLabel={m.sign.sign}
          busy={busy}
        />
      </StickyActions>
    </>
  );
}

function AddChainView({ request, busy, onDecide }: Props<'addChain'>) {
  const { m } = useI18n();
  const n = request.network;
  return (
    <>
      <Body>
        <SiteSection site={request.site} />
        <ActionTextSection text={m.chain.addAction(n.name)} />
        <ReviewSection title={m.chain.addTitle} testId="section-network">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[13px]">
            <dt className="text-muted-foreground">{m.settings.networksPage.name}</dt>
            <dd className="font-medium">{n.name}</dd>
            <dt className="text-muted-foreground">{m.chain.chainId}</dt>
            <dd>{n.chainId}</dd>
            <dt className="text-muted-foreground">{m.chain.symbol}</dt>
            <dd>{n.nativeSymbol}</dd>
            <dt className="text-muted-foreground">{m.chain.rpc}</dt>
            <dd className="font-mono break-all">{n.rpcUrl}</dd>
            <dt className="text-muted-foreground">{m.chain.explorer}</dt>
            <dd className="font-mono break-all">{n.explorerUrl ?? m.chain.none}</dd>
          </dl>
        </ReviewSection>
        <Notice tone="caution">{m.chain.addNote}</Notice>
        {request.alreadyAdded && <Notice>{m.chain.alreadyAdded}</Notice>}
      </Body>
      <StickyActions>
        <DecisionBar
          warnings={[]}
          onReject={() => onDecide({ approve: false })}
          onApprove={() => onDecide({ approve: true })}
          approveLabel={m.chain.add}
          approveDisabled={request.alreadyAdded}
          busy={busy}
        />
      </StickyActions>
    </>
  );
}

function SwitchChainView({ request, busy, onDecide }: Props<'switchChain'>) {
  const { m } = useI18n();
  return (
    <>
      <Body>
        <SiteSection site={request.site} />
        <ActionTextSection text={m.chain.switchAction(request.to.name)} />
        <ReviewSection title={m.chain.switchTitle} testId="section-network">
          <div className="flex flex-col items-stretch gap-1 text-sm">
            <div className="rounded-md border bg-background p-2">
              <p className="text-xs text-muted-foreground">{m.chain.from}</p>
              <p className="font-medium">
                {request.from.name} <span className="text-xs text-muted-foreground">({request.from.chainId})</span>
              </p>
            </div>
            <ArrowDown className="mx-auto size-4 text-muted-foreground" aria-hidden />
            <div className="rounded-md border border-primary/40 bg-accent p-2">
              <p className="text-xs text-muted-foreground">{m.chain.to}</p>
              <p className="font-medium">
                {request.to.name} <span className="text-xs text-muted-foreground">({request.to.chainId})</span>
              </p>
            </div>
          </div>
        </ReviewSection>
      </Body>
      <StickyActions>
        <DecisionBar
          warnings={[]}
          onReject={() => onDecide({ approve: false })}
          onApprove={() => onDecide({ approve: true })}
          approveLabel={m.chain.switch}
          busy={busy}
        />
      </StickyActions>
    </>
  );
}
