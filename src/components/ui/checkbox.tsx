/**
 * Native checkbox styled to match. (shadcn/ui uses @radix-ui/react-checkbox; a native
 * input is enough here and avoids another dependency.)
 */
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

function Checkbox({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <input
      type="checkbox"
      data-slot="checkbox"
      className={cn('mt-0.5 size-4 shrink-0 rounded border-input accent-primary', className)}
      {...props}
    />
  );
}

export { Checkbox };
