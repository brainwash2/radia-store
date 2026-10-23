import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';

type Tone = 'default' | 'attention';

type Props = {
  label: string;
  value: string;
  hint?: string;
  /** Makes the whole card a link (e.g. "to confirm" -> the filtered orders list). */
  href?: string;
  /** `attention` highlights a number somebody has to act on. Only used when `emphasize` is true. */
  tone?: Tone;
  emphasize?: boolean;
};

export function MetricCard({ label, value, hint, href, tone = 'default', emphasize = false }: Props) {
  const highlighted = emphasize && tone === 'attention';
  const body = (
    <div
      className={cn(
        'h-full rounded-md border bg-card p-4 shadow-sm transition-colors',
        highlighted ? 'border-primary/60 bg-primary/5' : 'border-border',
        href && 'hover:border-primary/60',
      )}
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn('mt-2 font-serif text-3xl leading-none', highlighted && 'text-primary')}>{value}</p>
      {hint ? <p className="mt-2 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );

  if (!href) return body;
  return (
    <Link href={href} className="block h-full rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {body}
    </Link>
  );
}
