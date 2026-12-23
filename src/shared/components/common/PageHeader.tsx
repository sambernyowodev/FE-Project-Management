import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

interface PageHeaderProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  iconClassName?: string;
  backTo?: string;
  backLabel?: string;
  actions?: ReactNode;
  badge?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  icon: Icon,
  iconClassName,
  backTo,
  backLabel = 'Back',
  actions,
  badge,
  className,
}: Readonly<PageHeaderProps>) {
  const navigate = useNavigate();

  return (
    <div
      className={cn(
        'flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-outline-variant pb-6',
        className
      )}
    >
      <div className="flex flex-col gap-1 min-w-0">
        {backTo && (
          <button
            type="button"
            onClick={() => navigate(backTo)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-secondary hover:text-primary transition-colors mb-1 w-fit cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>
        )}
        <div className="flex items-center gap-2.5 flex-wrap">
          {Icon && (
            <div
              className={cn(
                'p-2 bg-primary/10 text-primary border border-primary/20 rounded-lg shrink-0',
                iconClassName
              )}
            >
              <Icon className="w-6 h-6" />
            </div>
          )}
          <h1 className="text-2xl md:text-3xl font-bold text-on-background tracking-tight">
            {title}
          </h1>
          {badge}
        </div>
        {description && (
          <p className="text-secondary text-sm mt-0.5">{description}</p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full md:w-auto justify-start md:justify-end">
          {actions}
        </div>
      )}
    </div>
  );
}
