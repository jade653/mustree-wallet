import { EyeOff } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { DemoBadge } from './demo-badge';

/**
 * Shows recovery words, blurred until the user clicks. Words are not selectable as one
 * block of text (user-select: none) to discourage copying into the clipboard.
 */
export function WordGrid({
  words,
  revealLabel,
  revealHint,
  isDemo,
  onReveal,
}: {
  words: string[];
  revealLabel: string;
  revealHint?: string;
  isDemo: boolean;
  onReveal?: () => void;
}) {
  const [revealed, setRevealed] = useState(false);
  return (
    <div className="relative rounded-lg border bg-card p-3">
      {isDemo && (
        <div className="mb-2 flex justify-end">
          <DemoBadge />
        </div>
      )}
      <ol
        className={cn('grid grid-cols-3 gap-2 select-none', !revealed && 'blur-sm')}
        aria-hidden={!revealed}
        translate="no"
      >
        {words.map((word, i) => (
          <li key={i} className="flex items-center gap-1.5 rounded-md bg-muted px-2 py-1.5 font-mono text-sm">
            <span className="w-5 text-right text-xs text-muted-foreground">{i + 1}</span>
            <span>{revealed ? word : '••••'}</span>
          </li>
        ))}
      </ol>
      {!revealed && (
        <button
          type="button"
          data-testid="reveal-words"
          onClick={() => {
            setRevealed(true);
            onReveal?.();
          }}
          className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-lg bg-card/60 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <EyeOff className="size-5" aria-hidden />
          {revealLabel}
          {revealHint && <span className="text-xs font-normal text-muted-foreground">{revealHint}</span>}
        </button>
      )}
    </div>
  );
}
