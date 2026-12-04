import { useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import type { ReviewWarning } from '@mustree/wallet-core';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { WarningList } from './sections';

/**
 * Reject / approve buttons.
 * - Neither button is focused by default, and Enter does nothing (no form submit),
 *   so a stray key press cannot approve.
 * - With warnings, approving opens a second confirmation that needs a checkbox.
 *   Focus starts on "Go back" there.
 */
export function DecisionBar({
  warnings,
  onReject,
  onApprove,
  approveLabel,
  rejectLabel,
  busy = false,
  approveDisabled = false,
}: {
  warnings: ReviewWarning[];
  onReject: () => void;
  onApprove: () => void;
  approveLabel?: string;
  rejectLabel?: string;
  busy?: boolean;
  approveDisabled?: boolean;
}) {
  const { m } = useI18n();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [ack, setAck] = useState(false);
  const goBackRef = useRef<HTMLButtonElement>(null);
  const hasWarnings = warnings.length > 0;
  const hasDanger = warnings.some((w) => w.severity === 'danger');

  const handleApprove = () => {
    if (hasWarnings) {
      setAck(false);
      setConfirmOpen(true);
    } else {
      onApprove();
    }
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={onReject} disabled={busy} data-testid="reject">
          {rejectLabel ?? m.review.reject}
        </Button>
        <Button
          variant={hasDanger ? 'danger-outline' : 'default'}
          onClick={handleApprove}
          disabled={busy || approveDisabled}
          data-testid="approve"
          className="whitespace-normal leading-tight"
        >
          {hasWarnings ? m.review.approveWithWarnings : (approveLabel ?? m.review.approve)}
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent
          closeLabel={m.common.close}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            goBackRef.current?.focus();
          }}
          data-testid="warning-confirm"
        >
          <DialogHeader>
            <DialogTitle>{m.review.confirmDialog.title}</DialogTitle>
            <DialogDescription>{m.review.confirmDialog.desc}</DialogDescription>
          </DialogHeader>
          <WarningList warnings={warnings} />
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={ack} onChange={(e) => setAck(e.target.checked)} data-testid="warning-ack" />
            <span>{m.review.confirmDialog.ack}</span>
          </label>
          <DialogFooter>
            <Button ref={goBackRef} variant="outline" onClick={() => setConfirmOpen(false)}>
              {m.review.confirmDialog.goBack}
            </Button>
            <Button
              variant="destructive"
              disabled={!ack || busy}
              data-testid="warning-approve"
              onClick={() => {
                setConfirmOpen(false);
                onApprove();
              }}
            >
              {approveLabel ?? m.review.confirmDialog.approveAnyway}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
