import { parseLocalDate, formatDate } from './formatter';
import type { Holiday } from '@/modules/master/holidays/types';

export interface ActivityCalculationItem {
  mandays?: number | null;
  progressPct?: number | null;
  progress_pct?: number | null;
  startDate?: string | null;
  start_date?: string | null;
  endDate?: string | null;
  end_date?: string | null;
  actualStart?: string | null;
  actual_start?: string | null;
  actualEnd?: string | null;
  actual_end?: string | null;
  parentId?: string | null;
  parent_id?: string | null;
}

export interface ParentRollupMetrics {
  mandays: number;
  progressPct: number;
  startDate: string | null;
  endDate: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  durationDays: number;
}

/**
 * Calculates aggregated rollup metrics for a parent task based on its subtasks.
 */
export function calculateParentRollupMetrics(subtasks: ActivityCalculationItem[]): ParentRollupMetrics {
  if (!subtasks || subtasks.length === 0) {
    return {
      mandays: 0,
      progressPct: 0,
      startDate: null,
      endDate: null,
      actualStart: null,
      actualEnd: null,
      durationDays: 0,
    };
  }

  const totalMandays = subtasks.reduce((sum, curr) => sum + Math.round(Number(curr.mandays) || 0), 0);

  let progressPct: number;
  if (totalMandays > 0) {
    const weightedSum = subtasks.reduce((sum, curr) => {
      const pct = Number(curr.progressPct ?? curr.progress_pct ?? 0);
      const md = Math.round(Number(curr.mandays) || 0);
      return sum + (pct * md);
    }, 0);
    progressPct = Math.round(weightedSum / totalMandays);
  } else {
    const avgSum = subtasks.reduce((sum, curr) => {
      const pct = Number(curr.progressPct ?? curr.progress_pct ?? 0);
      return sum + pct;
    }, 0);
    progressPct = Math.round(avgSum / subtasks.length);
  }

  const validStartDates = subtasks
    .map(a => a.startDate || a.start_date)
    .filter(Boolean) as string[];
  const validEndDates = subtasks
    .map(a => a.endDate || a.end_date)
    .filter(Boolean) as string[];

  const validActualStarts = subtasks
    .map(a => a.actualStart || a.actual_start || a.startDate || a.start_date)
    .filter(Boolean) as string[];
  const validActualEnds = subtasks
    .map(a => a.actualEnd || a.actual_end || a.endDate || a.end_date)
    .filter(Boolean) as string[];

  const startDate = validStartDates.length > 0 ? [...validStartDates].sort()[0] : null;
  const endDate = validEndDates.length > 0 ? [...validEndDates].sort().reverse()[0] : null;

  const actualStart = validActualStarts.length > 0 ? [...validActualStarts].sort()[0] : (startDate || null);
  const actualEnd = validActualEnds.length > 0 ? [...validActualEnds].sort().reverse()[0] : (endDate || null);

  const durationDays = (startDate && endDate) ? calculateCalendarDays(startDate, endDate) : 0;

  return {
    mandays: totalMandays,
    progressPct: Math.min(100, Math.max(0, progressPct)),
    startDate,
    endDate,
    actualStart,
    actualEnd,
    durationDays,
  };
}

/**
 * Calculates overall project progress percentage based on its activities.
 * Uses mandays-weighted progress if mandays are entered; otherwise uses average progress.
 * Automatically filters to root activities (activities without parent) to prevent double counting subtasks.
 */
export function calculateProjectProgress(activities?: ActivityCalculationItem[] | null): number {
  if (!activities || activities.length === 0) return 0;

  // Filter only root activities (activities without parent) to avoid double counting subtasks
  const rootActivities = activities.filter(a => !a.parentId && !a.parent_id);
  const targetActivities = rootActivities.length > 0 ? rootActivities : activities;

  const totalMandays = targetActivities.reduce((acc, curr) => {
    const md = Math.round(Number(curr.mandays) || 0);
    return acc + md;
  }, 0);

  if (totalMandays > 0) {
    const weightedProgress = targetActivities.reduce((acc, curr) => {
      const pct = Number(curr.progressPct ?? curr.progress_pct ?? 0);
      const md = Math.round(Number(curr.mandays) || 0);
      return acc + (pct * md);
    }, 0);
    return Math.round((weightedProgress / totalMandays) * 10) / 10;
  }

  const avgProgress = targetActivities.reduce((acc, curr) => {
    const pct = Number(curr.progressPct ?? curr.progress_pct ?? 0);
    return acc + pct;
  }, 0) / targetActivities.length;

  return Math.round(avgProgress * 10) / 10;
}

/**
 * Calculates dynamic actual schedule (earliest start date and latest end date) from activities.
 */
export function calculateProjectSchedule(
  activities?: ActivityCalculationItem[] | null,
  fallbackStartDate?: string | null,
  fallbackEndDate?: string | null
): { actualStart: string | null; actualEnd: string | null } {
  if (!activities || activities.length === 0) {
    return {
      actualStart: fallbackStartDate || null,
      actualEnd: fallbackEndDate || null,
    };
  }

  const validStartDates = activities
    .map(a => {
      const d = a.actualStart || a.actual_start || a.startDate || a.start_date;
      return d ? parseLocalDate(d) : null;
    })
    .filter((d): d is Date => d !== null);

  const validEndDates = activities
    .map(a => {
      const d = a.actualEnd || a.actual_end || a.endDate || a.end_date;
      return d ? parseLocalDate(d) : null;
    })
    .filter((d): d is Date => d !== null);

  const actualStart = validStartDates.length > 0
    ? formatDate(new Date(Math.min(...validStartDates.map(d => d.getTime()))), 'input')
    : (fallbackStartDate || null);

  const actualEnd = validEndDates.length > 0
    ? formatDate(new Date(Math.max(...validEndDates.map(d => d.getTime()))), 'input')
    : (fallbackEndDate || null);

  return { actualStart, actualEnd };
}

export type ScheduleVarianceStatus = 'delayed' | 'early' | 'shifted' | 'on_track' | 'empty';

export interface ScheduleVariance {
  status: ScheduleVarianceStatus;
  diffDays: number;
  startDiffDays: number;
  label: string;
  badgeClass: string;
  details: string;
  isDifferent: boolean;
}

/**
 * Compares planned project dates with actual dates and returns variance metrics.
 */
export function getScheduleVariance(
  planStart?: string | null,
  planEnd?: string | null,
  actualStart?: string | null,
  actualEnd?: string | null
): ScheduleVariance {
  if (!actualStart && !actualEnd) {
    return {
      status: 'empty',
      diffDays: 0,
      startDiffDays: 0,
      label: '-',
      badgeClass: '',
      details: 'Belum ada data jadwal actual',
      isDifferent: false,
    };
  }

  const pStart = parseLocalDate(planStart);
  const pEnd = parseLocalDate(planEnd);
  const aStart = parseLocalDate(actualStart);
  const aEnd = parseLocalDate(actualEnd);

  const diffDays = (pEnd && aEnd)
    ? Math.round((aEnd.getTime() - pEnd.getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  const startDiffDays = (pStart && aStart)
    ? Math.round((aStart.getTime() - pStart.getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  if (diffDays > 0) {
    return {
      status: 'delayed',
      diffDays,
      startDiffDays,
      label: `Terlambat (+${diffDays} hr)`,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50',
      details: `Jadwal selesai mundur ${diffDays} hari dari rencana (${formatDate(pEnd, 'short')} ➔ ${formatDate(aEnd, 'short')})`,
      isDifferent: true,
    };
  }

  if (diffDays < 0) {
    return {
      status: 'early',
      diffDays,
      startDiffDays,
      label: `Lebih Cepat (${diffDays} hr)`,
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50',
      details: `Jadwal selesai ${Math.abs(diffDays)} hari lebih awal dari rencana (${formatDate(pEnd, 'short')} ➔ ${formatDate(aEnd, 'short')})`,
      isDifferent: true,
    };
  }

  if (startDiffDays !== 0) {
    return {
      status: 'shifted',
      diffDays: 0,
      startDiffDays,
      label: startDiffDays > 0 ? `Mulai Mundur (+${startDiffDays} hr)` : `Mulai Maju (${startDiffDays} hr)`,
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50',
      details: `Tanggal mulai bergeser ${Math.abs(startDiffDays)} hari (${formatDate(pStart, 'short')} ➔ ${formatDate(aStart, 'short')}), tanggal selesai sesuai rencana`,
      isDifferent: true,
    };
  }

  return {
    status: 'on_track',
    diffDays: 0,
    startDiffDays: 0,
    label: 'Sesuai Plan',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
    details: 'Jadwal aktual tepat sesuai rencana',
    isDifferent: false,
  };
}

/**
 * Creates a Map for quick lookup of holidays by date string (YYYY-MM-DD).
 */
export function createHolidayMap(holidays: Holiday[]): Map<string, Holiday> {
  const map = new Map<string, Holiday>();
  (holidays || []).forEach(h => {
    if (h.holidayDate) {
      const dateKey = formatDate(h.holidayDate, 'iso');
      if (dateKey) {
        map.set(dateKey, h);
      }
    }
  });
  return map;
}

/**
 * Calculates accurate working mandays between start date and end date.
 * Excludes weekends (Saturday & Sunday) and national holidays from the master holidays list.
 */
export function calculateWorkingMandays(
  startDate: string | Date | null | undefined,
  endDate: string | Date | null | undefined,
  holidays?: Holiday[] | Map<string, Holiday> | Set<string>
): number {
  if (!startDate || !endDate) return 0;
  const start = parseLocalDate(startDate);
  const end = parseLocalDate(endDate);
  if (!start || !end || start > end) return 0;

  let holidayMap: Map<string, Holiday> | null = null;
  let holidaySet: Set<string> | null = null;

  if (holidays instanceof Map) {
    holidayMap = holidays;
  } else if (holidays instanceof Set) {
    holidaySet = holidays;
  } else if (Array.isArray(holidays)) {
    holidayMap = createHolidayMap(holidays);
  }

  let workingDays = 0;
  const current = new Date(start);

  while (current <= end) {
    const dayOfWeek = current.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // Sunday or Saturday

    if (!isWeekend) {
      const dateKey = formatDate(current, 'iso');
      let isHoliday = false;

      if (holidayMap && dateKey) {
        const hol = holidayMap.get(dateKey);
        isHoliday = Boolean(hol);
      } else if (holidaySet && dateKey) {
        isHoliday = holidaySet.has(dateKey);
      }

      if (!isHoliday) {
        workingDays += 1;
      }
    }

    current.setDate(current.getDate() + 1);
  }

  return workingDays;
}

/**
 * Calculates total calendar duration days between start date and end date.
 */
export function calculateCalendarDays(
  startDate: string | Date | null | undefined,
  endDate: string | Date | null | undefined
): number {
  if (!startDate || !endDate) return 0;
  const start = parseLocalDate(startDate);
  const end = parseLocalDate(endDate);
  if (!start || !end || start > end) return 0;

  const diffTime = end.getTime() - start.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
}

/**
 * Checks whether a given date is a national holiday.
 */
export function isNationalHoliday(
  date: string | Date | null | undefined,
  holidays?: Holiday[] | Map<string, Holiday>
): Holiday | null {
  if (!date) return null;
  const d = parseLocalDate(date);
  if (!d) return null;

  const dateKey = formatDate(d, 'iso');
  if (!dateKey) return null;

  if (holidays instanceof Map) {
    const h = holidays.get(dateKey);
    return h || null;
  }

  if (Array.isArray(holidays)) {
    const h = holidays.find(item => formatDate(item.holidayDate, 'iso') === dateKey);
    return h || null;
  }

  return null;
}
