import type { ComponentProps } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONES: Record<Tone, string> = {
  success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  warning: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  danger: 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400',
  info: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  neutral: 'text-muted-foreground',
};

/** Badge `outline` de shadcn teinté selon un statut métier. */
export function StatusBadge({ tone, className, ...props }: ComponentProps<typeof Badge> & { tone: Tone }) {
  return <Badge variant="outline" data-tone={tone} className={cn(TONES[tone], className)} {...props} />;
}
