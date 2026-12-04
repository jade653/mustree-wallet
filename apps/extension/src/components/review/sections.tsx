import { ArrowDownLeft, ArrowUpRight, BadgeCheck, CircleHelp, Globe, Lock, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { useI18n, type Messages } from '@/i18n';
import { formatAmount, formatDate, formatFiat, hostOf, isHttps } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDevControls } from '@/wallet/context';
import type {
  ActionSummary,
  AssetChangeEstimate,
  Counterparty,
  DataNode,
  FeeEstimate,
  Language,
  PermissionGrant,
  ReviewWarning,
  SiteInfo,
  TransactionReview,
  TypedDataView,
} from '@mustree/wallet-core';
import { FullAddress, ShortAddress } from '../address';
import { SiteAvatar } from '../avatar';
import { Notice } from '../notice';
import { Badge } from '../ui/badge';

// ---------------------------------------------------------------------------
// Section frame
// ---------------------------------------------------------------------------

export function ReviewSection({
  title,
  children,
  tone,
  testId,
}: {
  title: string;
  children: ReactNode;
  tone?: 'danger';
  testId?: string;
}) {
  return (
    <section
      data-testid={testId}
      className={cn('rounded-lg border bg-card p-3', tone === 'danger' && 'border-destructive/50 bg-danger-soft')}
    >
      <h2 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h2>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------
// 1. Requesting site
// ---------------------------------------------------------------------------

export function SiteSection({ site }: { site: SiteInfo | null }) {
  const { m } = useI18n();
  if (!site) {
    return (
      <ReviewSection title={m.review.sections.site} testId="section-site">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-md bg-accent text-accent-foreground">
            <Sparkles className="size-4" aria-hidden />
          </span>
          <p className="text-sm font-medium">{m.review.site.wallet}</p>
        </div>
      </ReviewSection>
    );
  }
  const secure = isHttps(site.origin);
  return (
    <ReviewSection title={m.review.sections.site} testId="section-site">
      {/* Never truncate the origin: the user must be able to read all of it. */}
      <div className="flex items-start gap-3">
        <SiteAvatar origin={site.origin} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold break-all" translate="no" data-testid="site-host">
            {hostOf(site.origin)}
          </p>
          <p className="mt-0.5 flex items-start gap-1 text-xs break-all text-muted-foreground" translate="no">
            {secure ? (
              <Lock className="mt-0.5 size-3 shrink-0" aria-hidden />
            ) : (
              <Globe className="mt-0.5 size-3 shrink-0" aria-hidden />
            )}
            {site.origin}
          </p>
          <Badge variant={site.isConnected ? 'secondary' : 'outline'} className="mt-1.5">
            {site.isConnected ? m.review.site.connected : m.review.site.notConnected}
          </Badge>
        </div>
      </div>
      {!secure && (
        <Notice tone="danger" className="mt-2">
          {m.review.site.notHttps}
        </Notice>
      )}
    </ReviewSection>
  );
}

// ---------------------------------------------------------------------------
// 2. What this does
// ---------------------------------------------------------------------------

export function actionText(m: Messages, action: ActionSummary, lang: Language): string {
  switch (action.type) {
    case 'nativeTransfer':
      return m.review.action.nativeTransfer(formatAmount(action.amount, lang), action.symbol);
    case 'tokenTransfer':
      return m.review.action.tokenTransfer(formatAmount(action.amount, lang), action.token.symbol);
    case 'tokenApproval':
      return action.allowance.kind === 'unlimited'
        ? m.review.action.tokenApprovalUnlimited(action.token.symbol)
        : m.review.action.tokenApprovalLimited(action.token.symbol, formatAmount(action.allowance.amount, lang));
    case 'nftApprovalForAll':
      return m.review.action.nftApprovalForAll(action.collection);
    case 'contractInteraction':
      return m.review.action.contractInteraction(action.method);
    case 'unknown':
      return m.review.action.unknown;
  }
}

export function ActionSection({ action, note }: { action: ActionSummary; note?: ReactNode }) {
  const { m, lang } = useI18n();
  const unknown = action.type === 'unknown';
  return (
    <ReviewSection title={m.review.sections.action} tone={unknown ? 'danger' : undefined} testId="section-action">
      <p className={cn('flex items-center gap-2 text-base font-semibold', unknown && 'text-danger-strong')}>
        {unknown && <CircleHelp className="size-5 shrink-0" aria-hidden />}
        <span data-testid="action-summary">{actionText(m, action, lang)}</span>
      </p>
      {unknown && <p className="mt-1 text-[13px] text-danger-strong">{m.review.action.unknownDesc}</p>}
      {note && <div className="mt-1 text-[13px] text-muted-foreground">{note}</div>}
    </ReviewSection>
  );
}

/** Simple text action section used by signature / chain screens. */
export function ActionTextSection({ text, note }: { text: string; note?: ReactNode }) {
  const { m } = useI18n();
  return (
    <ReviewSection title={m.review.sections.action} testId="section-action">
      <p className="text-base font-semibold" data-testid="action-summary">
        {text}
      </p>
      {note && <div className="mt-1 text-[13px] text-muted-foreground">{note}</div>}
    </ReviewSection>
  );
}

// ---------------------------------------------------------------------------
// 3. Expected balance changes (+ permissions granted)
// ---------------------------------------------------------------------------

function PermissionList({ permissions }: { permissions: PermissionGrant[] }) {
  const { m, lang } = useI18n();
  return (
    <div className="mt-2 space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{m.review.assets.permissionsTitle}</p>
      {permissions.map((p, i) =>
        p.kind === 'token' ? (
          <div key={i} className="rounded-md border bg-background p-2.5 text-sm" data-testid="permission-token">
            <p className={cn('font-medium', p.allowance.kind === 'unlimited' && 'text-danger-strong')}>
              {p.allowance.kind === 'unlimited'
                ? m.review.assets.tokenGrantUnlimited(p.token.symbol)
                : m.review.assets.tokenGrantLimited(formatAmount(p.allowance.amount, lang), p.token.symbol)}
            </p>
            <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
              <dt className="text-muted-foreground">{m.review.assets.token}</dt>
              <dd>
                {p.token.symbol} <span className="text-muted-foreground">({p.token.name})</span>
              </dd>
              <dt className="text-muted-foreground">{m.review.assets.limit}</dt>
              <dd>
                {p.allowance.kind === 'unlimited' ? (
                  <Badge variant="danger">{m.review.assets.unlimited}</Badge>
                ) : (
                  `${formatAmount(p.allowance.amount, lang)} ${p.token.symbol}`
                )}
              </dd>
              <dt className="text-muted-foreground">{m.review.assets.spender}</dt>
              <dd>
                <ShortAddress address={p.spender} />
              </dd>
              <dt className="text-muted-foreground">{m.review.assets.expires}</dt>
              <dd>{p.expiresAt === null ? m.review.assets.noExpiry : formatDate(p.expiresAt, lang)}</dd>
            </dl>
          </div>
        ) : (
          <div key={i} className="rounded-md border bg-background p-2.5 text-sm" data-testid="permission-nft">
            <p className="font-medium text-danger-strong">{m.review.assets.nftGrant(p.collection)}</p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {m.review.assets.spender}: <ShortAddress address={p.operator} />
            </p>
          </div>
        ),
      )}
    </div>
  );
}

export function AssetSection({
  estimate,
  permissions,
}: {
  estimate: AssetChangeEstimate;
  permissions: PermissionGrant[];
}) {
  const { m, lang } = useI18n();
  const dev = useDevControls();
  if (estimate.status === 'unknown') {
    return (
      <ReviewSection title={m.review.sections.assets} tone="danger" testId="section-assets">
        <p className="flex items-center gap-2 font-semibold text-danger-strong">
          <CircleHelp className="size-4" aria-hidden />
          {m.review.assets.unknown}
        </p>
        <p className="mt-1 text-[13px] text-danger-strong">{m.review.assets.unknownDesc}</p>
      </ReviewSection>
    );
  }
  return (
    <ReviewSection title={m.review.sections.assets} testId="section-assets">
      {estimate.changes.length === 0 ? (
        <p className="text-sm">{m.review.assets.noChange}</p>
      ) : (
        <ul className="space-y-1.5">
          {estimate.changes.map((c, i) => (
            <li key={i} className="flex items-center gap-2 text-sm">
              {c.direction === 'out' ? (
                <ArrowUpRight className="size-4 text-danger-strong" aria-label={m.review.assets.out} />
              ) : (
                <ArrowDownLeft className="size-4 text-success" aria-label={m.review.assets.in} />
              )}
              <span className={cn('font-semibold', c.direction === 'out' ? 'text-danger-strong' : 'text-success')}>
                {c.direction === 'out' ? '−' : '+'}
                {formatAmount(c.amount, lang)} {c.symbol}
              </span>
              {c.fiat && <span className="ml-auto text-muted-foreground">{formatFiat(c.fiat, lang)}</span>}
            </li>
          ))}
        </ul>
      )}
      {permissions.length > 0 && <PermissionList permissions={permissions} />}
      {dev && <p className="mt-2 text-[11px] text-muted-foreground">{m.review.assets.demoNote}</p>}
    </ReviewSection>
  );
}

/** Asset section for signatures that do not move assets directly. */
export function NoteAssetSection({ text, tone }: { text: string; tone?: 'caution' }) {
  const { m } = useI18n();
  return (
    <ReviewSection title={m.review.sections.assets} testId="section-assets">
      <p className={cn('text-sm', tone === 'caution' && 'text-caution-strong')}>{text}</p>
    </ReviewSection>
  );
}

// ---------------------------------------------------------------------------
// 4. Other party
// ---------------------------------------------------------------------------

export function CounterpartySection({ counterparty }: { counterparty: Counterparty }) {
  const { m } = useI18n();
  const c = counterparty;
  return (
    <ReviewSection title={m.review.sections.counterparty} testId="section-counterparty">
      <p className="text-xs text-muted-foreground">{m.review.counterparty.roles[c.role]}</p>
      {c.label && (
        <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold">
          {c.verified && <BadgeCheck className="size-4 text-success" aria-hidden />}
          {c.label}
        </p>
      )}
      <FullAddress address={c.address} className="mt-1" />
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Badge variant={c.verified ? 'success' : 'caution'}>
          {c.verified ? m.review.counterparty.verified : m.review.counterparty.unverified}
        </Badge>
        <Badge variant={c.firstInteraction ? 'caution' : 'secondary'}>
          {c.firstInteraction ? m.review.counterparty.firstInteraction : m.review.counterparty.knownBefore}
        </Badge>
        <Badge variant="outline">{m.review.counterparty.kinds[c.kind]}</Badge>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">{m.review.counterparty.compareHint}</p>
    </ReviewSection>
  );
}

// ---------------------------------------------------------------------------
// 5. Fee
// ---------------------------------------------------------------------------

export function FeeSection({ fee }: { fee: FeeEstimate | null }) {
  const { m, lang } = useI18n();
  return (
    <ReviewSection title={m.review.sections.fee} testId="section-fee">
      {fee === null ? (
        <p className="text-sm">{m.review.fee.none}</p>
      ) : (
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="text-muted-foreground">{m.review.fee.estimated}</span>
          <span className="font-medium">
            {formatAmount(fee.amount, lang, 8)} {fee.symbol}
            {fee.fiat && <span className="ml-1 text-muted-foreground">({formatFiat(fee.fiat, lang)})</span>}
          </span>
        </div>
      )}
    </ReviewSection>
  );
}

// ---------------------------------------------------------------------------
// 6. Warnings
// ---------------------------------------------------------------------------

export function WarningList({ warnings }: { warnings: ReviewWarning[] }) {
  const { m } = useI18n();
  return (
    <div className="space-y-2">
      {warnings.map((w) => (
        <Notice key={w.code} tone={w.severity} title={m.review.warnings[w.code].title}>
          {m.review.warnings[w.code].desc}
        </Notice>
      ))}
    </div>
  );
}

export function WarningsSection({ warnings }: { warnings: ReviewWarning[] }) {
  const { m } = useI18n();
  if (warnings.length === 0) return null;
  return (
    <ReviewSection title={m.review.sections.warnings} testId="section-warnings">
      <WarningList warnings={warnings} />
    </ReviewSection>
  );
}

// ---------------------------------------------------------------------------
// Raw data
// ---------------------------------------------------------------------------

export function RawDataDetails({ rawData }: { rawData: TransactionReview['rawData'] }) {
  const { m } = useI18n();
  if (!rawData || rawData.data === '0x') return null;
  return (
    <details className="rounded-lg border bg-card p-3 text-sm">
      <summary className="cursor-pointer font-medium">{m.review.rawData}</summary>
      {rawData.selector && (
        <p className="mt-2 text-xs">
          <span className="text-muted-foreground">{m.review.selector}: </span>
          <code className="font-mono">{rawData.selector}</code>
        </p>
      )}
      <pre className="mt-2 max-h-40 overflow-auto rounded bg-muted p-2 font-mono text-[11px] break-all whitespace-pre-wrap">
        {rawData.data}
      </pre>
    </details>
  );
}

// ---------------------------------------------------------------------------
// EIP-712 data
// ---------------------------------------------------------------------------

function DataTree({ nodes, depth = 0 }: { nodes: DataNode[]; depth?: number }) {
  return (
    <ul className={cn('space-y-1', depth > 0 && 'mt-1 border-l pl-3')}>
      {nodes.map((n, i) => (
        <li key={`${n.key}-${i}`} className="text-[13px]">
          <span className="text-muted-foreground">{n.key}</span>
          {n.value !== undefined && (
            <span className="ml-2 font-mono break-all" translate="no">
              {n.value}
            </span>
          )}
          {n.children && <DataTree nodes={n.children} depth={depth + 1} />}
        </li>
      ))}
    </ul>
  );
}

export function TypedDataDetails({ data, collapsible }: { data: TypedDataView; collapsible?: boolean }) {
  const { m } = useI18n();
  const body = (
    <div className="space-y-2">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
        <dt className="text-muted-foreground">{m.sign.primaryType}</dt>
        <dd className="font-mono">{data.primaryType}</dd>
        {data.domain.name && (
          <>
            <dt className="text-muted-foreground">{m.sign.domainName}</dt>
            <dd>{data.domain.name}</dd>
          </>
        )}
        {data.domain.chainId !== null && (
          <>
            <dt className="text-muted-foreground">{m.sign.chainId}</dt>
            <dd>{data.domain.chainId}</dd>
          </>
        )}
        {data.domain.verifyingContract && (
          <>
            <dt className="text-muted-foreground">{m.sign.verifyingContract}</dt>
            <dd>
              <ShortAddress address={data.domain.verifyingContract} />
            </dd>
          </>
        )}
      </dl>
      <div className="rounded bg-muted p-2">
        <DataTree nodes={data.message} />
      </div>
    </div>
  );
  if (collapsible) {
    return (
      <details className="rounded-lg border bg-card p-3 text-sm">
        <summary className="cursor-pointer font-medium">{m.review.rawData}</summary>
        <div className="mt-2">{body}</div>
      </details>
    );
  }
  return (
    <ReviewSection title={m.review.sections.data} testId="section-data">
      {body}
    </ReviewSection>
  );
}
