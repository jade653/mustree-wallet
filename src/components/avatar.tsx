import { cn } from '@/lib/utils';
import { hostOf } from '@/lib/format';

function hue(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 360;
  return h;
}

/** Letter avatar. No remote images (token logos / favicons are never fetched). */
function LetterAvatar({ seed, text, className }: { seed: string; text: string; className?: string }) {
  const h = hue(seed);
  return (
    <span
      aria-hidden
      className={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold', className)}
      style={{ backgroundColor: `oklch(0.92 0.05 ${h})`, color: `oklch(0.35 0.1 ${h})` }}
    >
      {text}
    </span>
  );
}

export function TokenAvatar({ symbol, className }: { symbol: string; className?: string }) {
  return <LetterAvatar seed={symbol} text={symbol.slice(0, 1).toUpperCase()} className={className} />;
}

export function SiteAvatar({ origin, className }: { origin: string; className?: string }) {
  const host = hostOf(origin);
  return <LetterAvatar seed={host} text={host.slice(0, 1).toUpperCase()} className={cn('rounded-md', className)} />;
}

/** Simple identicon-like block avatar from the address. */
export function AccountAvatar({ address, className }: { address: string; className?: string }) {
  const h1 = hue(address);
  const h2 = hue(address.split('').reverse().join(''));
  return (
    <span
      aria-hidden
      className={cn('inline-block size-8 shrink-0 rounded-full', className)}
      style={{ background: `linear-gradient(135deg, oklch(0.7 0.13 ${h1}), oklch(0.55 0.13 ${h2}))` }}
    />
  );
}
