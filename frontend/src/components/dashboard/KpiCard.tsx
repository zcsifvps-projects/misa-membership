import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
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

/** One admin KPI: white card, equal size, icon top-right, entire surface is a single link. */
export const KpiCard = ({ to, title, icon: Icon, iconClassName, value, description, descriptionClassName }: KpiCardProps) => (
  <Link
    to={to}
    className="group block h-full min-w-0 rounded-lg transition-transform duration-150 ease-out-strong active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-misa-blue focus-visible:ring-offset-2 focus-visible:ring-offset-background"
  >
    <Card className="flex h-full min-h-[8.75rem] flex-col gap-4 border-misa-line bg-white p-4 transition-[border-color,box-shadow] duration-150 ease-out-strong [@media(hover:hover)and(pointer:fine)]:group-hover:border-misa-blue/40 [@media(hover:hover)and(pointer:fine)]:group-hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-misa-muted">{title}</span>
        <Icon aria-hidden="true" className={cn('h-5 w-5 shrink-0', iconClassName)} />
      </div>
      <div className="min-w-0 space-y-1.5">
        <div className="break-words text-xl font-semibold tabular-nums tracking-tight text-misa-ink [overflow-wrap:anywhere] sm:text-[1.75rem] sm:leading-8">{value}</div>
        <p className={cn('text-xs text-misa-muted', descriptionClassName)}>{description}</p>
      </div>
    </Card>
  </Link>
);
