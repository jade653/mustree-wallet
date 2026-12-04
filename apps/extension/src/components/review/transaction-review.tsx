import type { ReactNode } from 'react';
import type { TransactionReview } from '@mustree/wallet-core';
import {
  ActionSection,
  AssetSection,
  CounterpartySection,
  FeeSection,
  RawDataDetails,
  SiteSection,
  WarningsSection,
} from './sections';

/**
 * The transaction review body, always in this order:
 * 1 site, 2 what it does, 3 balance changes, 4 other party, 5 fee, 6 warnings.
 * (7 = reject / approve, rendered by the caller in the sticky footer.)
 */
export function TransactionReviewBody({
  review,
  actionNote,
  extra,
}: {
  review: TransactionReview;
  actionNote?: ReactNode;
  /** Shown after the warnings, e.g. raw typed data. */
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5" data-testid="transaction-review">
      <SiteSection site={review.site} />
      <ActionSection action={review.action} note={actionNote} />
      <AssetSection estimate={review.assetChanges} permissions={review.permissions} />
      {review.counterparty && <CounterpartySection counterparty={review.counterparty} />}
      <FeeSection fee={review.fee} />
      <WarningsSection warnings={review.warnings} />
      <RawDataDetails rawData={review.rawData} />
      {extra}
    </div>
  );
}
