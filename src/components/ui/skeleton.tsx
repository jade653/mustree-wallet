/** From shadcn/ui (MIT) apps/v4/registry/new-york-v4/ui/skeleton.tsx. Changes: bg-muted. */
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="skeleton" className={cn('animate-pulse rounded-md bg-muted', className)} {...props} />;
}

export { Skeleton };
