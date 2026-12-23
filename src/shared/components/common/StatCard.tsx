import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

export type StatCardTone = 'primary' | 'blue' | 'emerald' | 'amber' | 'violet' | 'rose' | 'purple';
export type StatCardVariant = 'surface' | 'tinted';

interface StatCardProps {
  label: string;
  value: ReactNode;
  valueClassName?: string;
  valueTitle?: string;
  unit?: string;
  subtitle?: ReactNode;
  footer?: ReactNode;
  icon: LucideIcon;
  tone?: StatCardTone;
  variant?: StatCardVariant;
  accentStrip?: 'left' | 'right' | 'none';
  className?: string;
}

const surfaceToneStyles: Record<StatCardTone, { border: string; label: string; value: string; icon: string; strip: string }> = {
  primary: {
    border: 'border-outline-variant',
    label: 'text-secondary',
    value: 'text-on-background',
    icon: 'bg-primary/10 text-primary border-primary/20',
    strip: 'bg-primary',
  },
  blue: {
    border: 'border-blue-500/30',
    label: 'text-blue-700 dark:text-blue-400',
    value: 'text-blue-600 dark:text-blue-300',
    icon: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
    strip: 'bg-blue-600',
  },
  emerald: {
    border: 'border-emerald-500/30',
    label: 'text-emerald-700 dark:text-emerald-400',
    value: 'text-emerald-600 dark:text-emerald-300',
    icon: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    strip: 'bg-emerald-500',
  },
  amber: {
    border: 'border-amber-500/30',
    label: 'text-amber-700 dark:text-amber-400',
    value: 'text-amber-600 dark:text-amber-300',
    icon: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    strip: 'bg-amber-500',
  },
  violet: {
    border: 'border-violet-500/30',
    label: 'text-violet-700 dark:text-violet-400',
    value: 'text-violet-600 dark:text-violet-300',
    icon: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20',
    strip: 'bg-violet-600',
  },
  purple: {
    border: 'border-purple-500/30',
    label: 'text-purple-700 dark:text-purple-400',
    value: 'text-purple-600 dark:text-purple-300',
    icon: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
    strip: 'bg-purple-600',
  },
  rose: {
    border: 'border-rose-500/30',
    label: 'text-rose-700 dark:text-rose-400',
    value: 'text-rose-600 dark:text-rose-300',
    icon: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
    strip: 'bg-rose-600',
  },
};

const tintedToneStyles: Record<StatCardTone, { container: string; label: string; value: string; unit: string; icon: string; strip: string; divider: string }> = {
  primary: {
    container: 'bg-primary/5 dark:bg-primary/15 border-primary/25 hover:border-primary/50',
    label: 'text-primary dark:text-blue-200',
    value: 'text-on-background',
    unit: 'text-secondary',
    icon: 'bg-primary/15 text-primary border-primary/20',
    strip: 'bg-primary',
    divider: 'border-primary/15',
  },
  blue: {
    container: 'bg-blue-50/70 dark:bg-blue-950/35 border-blue-200/80 dark:border-blue-500/25 hover:border-blue-400 dark:hover:border-blue-400/50',
    label: 'text-blue-900/80 dark:text-blue-300',
    value: 'text-blue-950 dark:text-blue-50',
    unit: 'text-blue-800/70 dark:text-blue-300/80',
    icon: 'bg-blue-600/15 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300 border-blue-600/20 dark:border-blue-400/25',
    strip: 'bg-blue-500',
    divider: 'border-blue-200/60 dark:border-blue-500/20',
  },
  emerald: {
    container: 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-200/80 dark:border-emerald-500/25 hover:border-emerald-400 dark:hover:border-emerald-400/50',
    label: 'text-emerald-900/80 dark:text-emerald-300',
    value: 'text-emerald-950 dark:text-emerald-50',
    unit: 'text-emerald-800/70 dark:text-emerald-300/80',
    icon: 'bg-emerald-600/15 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border-emerald-600/20 dark:border-emerald-400/25',
    strip: 'bg-emerald-500',
    divider: 'border-emerald-200/60 dark:border-emerald-500/20',
  },
  amber: {
    container: 'bg-amber-50/70 dark:bg-amber-950/35 border-amber-200/80 dark:border-amber-500/25 hover:border-amber-400 dark:hover:border-amber-400/50',
    label: 'text-amber-900/80 dark:text-amber-300',
    value: 'text-amber-950 dark:text-amber-50',
    unit: 'text-amber-800/70 dark:text-amber-300/80',
    icon: 'bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500/20 dark:border-amber-400/25',
    strip: 'bg-amber-500',
    divider: 'border-amber-200/60 dark:border-amber-500/20',
  },
  violet: {
    container: 'bg-violet-50/70 dark:bg-violet-950/35 border-violet-200/80 dark:border-violet-500/25 hover:border-violet-400 dark:hover:border-violet-400/50',
    label: 'text-violet-900/80 dark:text-violet-300',
    value: 'text-violet-950 dark:text-violet-50',
    unit: 'text-violet-800/70 dark:text-violet-300/80',
    icon: 'bg-violet-600/15 dark:bg-violet-500/20 text-violet-600 dark:text-violet-300 border-violet-600/20 dark:border-violet-400/25',
    strip: 'bg-violet-500',
    divider: 'border-violet-200/60 dark:border-violet-500/20',
  },
  purple: {
    container: 'bg-purple-50/70 dark:bg-purple-950/35 border-purple-200/80 dark:border-purple-500/25 hover:border-purple-400 dark:hover:border-purple-400/50',
    label: 'text-purple-900/80 dark:text-purple-300',
    value: 'text-purple-950 dark:text-purple-50',
    unit: 'text-purple-800/70 dark:text-purple-300/80',
    icon: 'bg-purple-600/15 dark:bg-purple-500/20 text-purple-600 dark:text-purple-300 border-purple-600/20 dark:border-purple-400/25',
    strip: 'bg-purple-500',
    divider: 'border-purple-200/60 dark:border-purple-500/20',
  },
  rose: {
    container: 'bg-rose-50/70 dark:bg-rose-950/35 border-rose-200/80 dark:border-rose-500/25 hover:border-rose-400 dark:hover:border-rose-400/50',
    label: 'text-rose-900/80 dark:text-rose-300',
    value: 'text-rose-950 dark:text-rose-50',
    unit: 'text-rose-800/70 dark:text-rose-300/80',
    icon: 'bg-rose-600/15 dark:bg-rose-500/20 text-rose-600 dark:text-rose-300 border-rose-600/20 dark:border-rose-400/25',
    strip: 'bg-rose-500',
    divider: 'border-rose-200/60 dark:border-rose-500/20',
  },
};

export function StatCard({
  label,
  value,
  valueClassName,
  valueTitle,
  unit,
  subtitle,
  footer,
  icon: Icon,
  tone = 'primary',
  variant = 'surface',
  accentStrip = 'none',
  className,
}: Readonly<StatCardProps>) {
  if (variant === 'tinted') {
    const styles = tintedToneStyles[tone];
    return (
      <div
        className={cn(
          'border rounded-xl p-5 shadow-sm flex flex-col justify-between gap-3 relative overflow-hidden group transition-colors duration-200',
          styles.container,
          className
        )}
      >
        {accentStrip === 'left' && (
          <div className={cn('absolute top-0 left-0 w-1 h-full opacity-80 group-hover:opacity-100 transition-opacity', styles.strip)} />
        )}
        {accentStrip === 'right' && (
          <div className={cn('absolute top-0 right-0 w-1.5 h-full opacity-85', styles.strip)} />
        )}
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col min-w-0 flex-1">
            <span className={cn('text-xs font-bold uppercase tracking-wider', styles.label)}>
              {label}
            </span>
            <div className="flex items-baseline gap-1.5 mt-1 min-w-0">
              <span
                title={valueTitle}
                className={cn('text-2xl font-black tracking-tight break-words min-w-0', styles.value, valueClassName)}
              >
                {value}
              </span>
              {unit && (
                <span className={cn('text-[11px] font-semibold shrink-0', styles.unit)}>
                  {unit}
                </span>
              )}
            </div>
            {subtitle && (
              <div className="text-[11px] text-secondary mt-0.5 font-medium">
                {subtitle}
              </div>
            )}
          </div>
          <div
            className={cn(
              'w-12 h-12 rounded-xl border flex items-center justify-center shrink-0',
              styles.icon
            )}
          >
            <Icon className="w-6 h-6" />
          </div>
        </div>
        {footer && (
          <div className={cn('pt-2 border-t text-xs font-semibold', styles.divider)}>
            {footer}
          </div>
        )}
      </div>
    );
  }

  const styles = surfaceToneStyles[tone];
  return (
    <div
      className={cn(
        'bg-surface-container-lowest border rounded-xl p-5 shadow-sm flex flex-col justify-between gap-3 relative overflow-hidden',
        styles.border,
        className
      )}
    >
      {accentStrip === 'left' && (
        <div className={cn('absolute top-0 left-0 w-1.5 h-full', styles.strip)} />
      )}
      {accentStrip === 'right' && (
        <div className={cn('absolute top-0 right-0 w-2 h-full', styles.strip)} />
      )}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col min-w-0 flex-1">
          <span className={cn('text-xs font-bold uppercase tracking-wider', styles.label)}>
            {label}
          </span>
          <div className="flex items-baseline gap-1.5 mt-1 min-w-0">
            <span
              title={valueTitle}
              className={cn('text-2xl font-black tracking-tight break-words min-w-0', styles.value, valueClassName)}
            >
              {value}
            </span>
            {unit && (
              <span className="text-[11px] font-semibold text-secondary shrink-0">
                {unit}
              </span>
            )}
          </div>
          {subtitle && (
            <div className="text-[11px] text-secondary mt-0.5 font-medium">
              {subtitle}
            </div>
          )}
        </div>
        <div
          className={cn(
            'w-12 h-12 rounded-xl border flex items-center justify-center shrink-0',
            styles.icon
          )}
        >
          <Icon className="w-6 h-6" />
        </div>
      </div>
      {footer && (
        <div className="pt-2 border-t border-outline-variant/60 text-xs font-semibold">
          {footer}
        </div>
      )}
    </div>
  );
}
