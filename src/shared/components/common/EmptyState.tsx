import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Inbox } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

interface EmptyStateProps {
  icon?: LucideIcon;
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon = Inbox,
  title = 'No data found',
  description = 'Try adjusting your search keywords or filter criteria.',
  action,
  className,
}: Readonly<EmptyStateProps>) {
  return (
    <div
      className={cn(
        'p-12 md:p-16 text-center text-secondary flex flex-col items-center justify-center gap-2',
        className
      )}
    >
      <Icon className="w-10 h-10 text-secondary/40" />
      <span className="font-bold text-sm text-on-background">{title}</span>
      {description && <span className="text-xs max-w-md">{description}</span>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

interface LoadingStateProps {
  message?: string;
  className?: string;
}

export function LoadingState({
  message = 'Loading data...',
  className,
}: Readonly<LoadingStateProps>) {
  return (
    <div
      className={cn(
        'p-12 md:p-16 flex flex-col items-center justify-center gap-3 text-secondary',
        className
      )}
    >
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      <span className="text-xs font-semibold">{message}</span>
    </div>
  );
}
