import { cn } from "@/shared/lib/utils";
import {
  ProjectStatus,
  SupportTicketStatus,
} from "@/shared/constants/enums";

type StatusType =
  | keyof typeof ProjectStatus
  | keyof typeof SupportTicketStatus
  | 'DEPLOYMENT';

const statusStyles: Record<StatusType, string> = {
  PLANNING: "bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-500/25",
  IN_PROGRESS: "bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/25",
  SIT: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/25",
  UAT: "bg-blue-500/10 text-blue-800 dark:text-blue-300 border-blue-500/25",
  PENTEST: "bg-yellow-500/15 text-yellow-800 dark:text-yellow-300 border-yellow-500/30",
  FUT: "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/25",
  DEPLOYMENT: "bg-teal-500/10 text-teal-800 dark:text-teal-300 border-teal-500/25",
  CLOSED: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  ON_HOLD: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25",
  CANCELLED: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25",
  OPEN: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25",
  DEV_DONE: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
  SIT_DONE: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/25",
  UAT_DONE: "bg-blue-500/10 text-blue-800 dark:text-blue-300 border-blue-500/25",
  DONE: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
};

export function StatusBadge({ status, className }: Readonly<{ status: string; className?: string }>) {
  const lookupKey = status.replaceAll(' ', '_') as StatusType;
  const style = statusStyles[lookupKey] || "bg-surface-container-high text-secondary border-outline-variant";

  return (
    <span className={cn("px-2.5 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center justify-center uppercase whitespace-nowrap", style, className)}>
      {status.replaceAll('_', ' ')}
    </span>
  );
}
