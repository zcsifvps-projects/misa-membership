import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface KpiCardProps {
  /** Where the whole card goes. It is rendered as one real link (works with keyboard, middle-click, new tab). */
  to: string;
  title: string;
  icon: LucideIcon;
  /** Text colour class for the icon, e.g. text-misa-blue. */
  iconClassName: string;
  value: ReactNode;
  description: ReactNode;
  descriptionClassName?: string;
}

/**
 * One admin KPI: white card, equal size, icon top-right, the entire surface is a single link.
 * Hover (real pointers only): lifts 2px, soft navy border, slightly deeper shadow; see `.kpi-card` in globals.css.
 */
export const KpiCard = ({ to, title, icon: Icon, iconClassName, value, description, descriptionClassName }: KpiCardProps) => (
  <Link to={to} className="kpi-card flex h-full min-h-[8.75rem] min-w-0 flex-col gap-4 rounded-lg p-4 sm:p-5">
    <div className="flex items-start justify-between gap-3">
      <span className="text-sm font-medium text-misa-muted">{title}</span>
      <Icon aria-hidden="true" className={cn('h-5 w-5 shrink-0', iconClassName)} />
    </div>
    <div className="min-w-0 space-y-1.5">
      <div className="break-words text-xl font-semibold tabular-nums tracking-tight text-misa-ink [overflow-wrap:anywhere] sm:text-[1.75rem] sm:leading-8">{value}</div>
      <p className={cn('text-xs text-misa-muted', descriptionClassName)}>{description}</p>
    </div>
  </Link>
);
