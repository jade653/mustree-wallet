import { groupAddress, shortAddress } from '@/lib/format';
import { cn } from '@/lib/utils';
import { CopyButton } from './copy-button';

/** Full address in 4-character groups, so it can be compared character by character. */
export function FullAddress({ address, className, copy = true }: { address: string; className?: string; copy?: boolean }) {
  const groups = groupAddress(address);
  return (
    <div className={cn('flex items-start gap-1', className)}>
      <code className="flex min-w-0 flex-1 flex-wrap gap-x-1.5 gap-y-0.5 font-mono text-[13px] leading-5 break-all" translate="no">
        {groups.map((g, i) => (
          <span key={i} className={i % 2 === 1 ? 'text-foreground' : 'text-foreground/70'}>
            {g}
          </span>
        ))}
      </code>
      {copy && <CopyButton text={address} compact />}
    </div>
  );
}

export function ShortAddress({ address, className }: { address: string; className?: string }) {
  return (
    <span className={cn('font-mono', className)} title={address} translate="no">
      {shortAddress(address)}
    </span>
  );
}
