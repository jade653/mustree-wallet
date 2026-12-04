import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** From shadcn/ui (MIT): merge class names, later Tailwind classes win. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
