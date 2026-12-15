import type { HTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { CARD, MONEY } from '../../theme.ts';

export type CardProps = HTMLAttributes<HTMLDivElement>;

export function Card({ className, ...props }: CardProps) {
  return <div className={`${CARD}${className ? ` ${className}` : ''}`} {...props} />;
}

export interface SectionHeaderProps {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function SectionHeader({ icon: Icon, title, subtitle, action }: SectionHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex shrink-0 items-center justify-center rounded-xl bg-slate-100 p-2 text-slate-700">
          <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <h2 className="truncate font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export type StatTileAccent = 'default' | 'amber' | 'rose' | 'emerald' | 'slate-dark';

export interface StatTileProps {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  accent?: StatTileAccent;
}

const STAT_TILE_STYLES: Record<
  StatTileAccent,
  { tile: string; label: string; icon: string; value: string }
> = {
  default: {
    tile: 'border-slate-100 bg-slate-50',
    label: 'text-slate-500',
    icon: 'text-slate-500',
    value: MONEY,
  },
  amber: {
    tile: 'border-amber-100 bg-amber-50',
    label: 'text-amber-800',
    icon: 'text-amber-700',
    value: MONEY,
  },
  rose: {
    tile: 'border-rose-100 bg-rose-50',
    label: 'text-rose-800',
    icon: 'text-rose-700',
    value: MONEY,
  },
  emerald: {
    tile: 'border-emerald-100 bg-emerald-50',
    label: 'text-emerald-800',
    icon: 'text-emerald-700',
    value: MONEY,
  },
  'slate-dark': {
    tile: 'border-slate-900 bg-slate-900 text-white',
    label: 'text-slate-300',
    icon: 'text-slate-300',
    value: 'tabular-nums font-bold tracking-tight text-white',
  },
};

export function StatTile({ label, value, icon: Icon, accent = 'default' }: StatTileProps) {
  const styles = STAT_TILE_STYLES[accent];

  return (
    <div className={`rounded-2xl border p-4 ${styles.tile}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-xs font-medium ${styles.label}`}>{label}</span>
        {Icon && <Icon aria-hidden="true" className={`h-4 w-4 ${styles.icon}`} strokeWidth={2} />}
      </div>
      <div className={`mt-2 text-xl ${styles.value}`}>{value}</div>
    </div>
  );
}

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
}

export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <Icon aria-hidden="true" className="mb-3 h-8 w-8 text-slate-400" strokeWidth={2} />
      <h3 className="font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
    </div>
  );
}
