import { ALL_SUPPORT_CATEGORY_META, SLA_RULE_MAP, type SupportCategoryMeta } from './constants';
import type { SupportCategory, SupportTicketFormState } from './types';
import { SupportTicketStatus } from '@/shared/constants/enums';

export function normalizeSupportCategory(value?: string | null): SupportCategory {
  const upper = (value || '').trim().toUpperCase();
  if (upper === 'WFC' || upper === 'MOANA' || upper === 'HUM') {
    return upper;
  }
  return 'GENERAL';
}

export function getSupportCategoryMeta(value?: string | null): SupportCategoryMeta {
  return ALL_SUPPORT_CATEGORY_META[normalizeSupportCategory(value)];
}

export function toDateInputValue(value?: string | null): string {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toDateTimeInputValue(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
      return value.slice(0, 16);
    }
    return '';
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function getNowDateTimeInput(): string {
  return toDateTimeInputValue(new Date().toISOString());
}

export function getTodayDateInput(): string {
  return toDateInputValue(new Date().toISOString());
}

export function getStartOfCurrentYearDateInput(): string {
  const year = new Date().getFullYear();
  return `${year}-01-01`;
}

export function toIsoTimestampOrNull(value?: string | null): string | null {
  if (!value?.trim()) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T00:00:00.000Z`;
  }
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function parseHoursValue(raw?: string | number | null): number {
  if (raw === null || raw === undefined || raw === '') return 0;
  const normalized = String(raw).replace(',', '.');
  const num = Number.parseFloat(normalized);
  if (Number.isNaN(num) || num < 0) return 0;
  return num;
}

export function calculateMandaysFromHours(hours: number): number {
  if (!Number.isFinite(hours) || hours <= 0) return 0;
  return Number((hours / 8).toFixed(2));
}

export interface SlaEvaluation {
  recommendedStatus: 'Achieved' | 'Not Achieved' | null;
  responseDiffHours: number | null;
  resolutionDiffHours: number | null;
  summary: string;
}

export function evaluateSlaStatus(params: {
  severity?: string | null;
  reportedAt?: string | null;
  responseAt?: string | null;
  resolvedAt?: string | null;
}): SlaEvaluation {
  const rule = params.severity ? SLA_RULE_MAP[params.severity.toLowerCase()] : undefined;
  if (!rule || !params.reportedAt) {
    return {
      recommendedStatus: null,
      responseDiffHours: null,
      resolutionDiffHours: null,
      summary: '',
    };
  }

  const reportedDate = new Date(params.reportedAt);
  if (Number.isNaN(reportedDate.getTime())) {
    return {
      recommendedStatus: null,
      responseDiffHours: null,
      resolutionDiffHours: null,
      summary: '',
    };
  }

  let responseDiffHours: number | null = null;
  let resolutionDiffHours: number | null = null;
  let breached = false;
  const parts: string[] = [];

  if (params.responseAt) {
    const responseDate = new Date(params.responseAt);
    if (!Number.isNaN(responseDate.getTime())) {
      responseDiffHours = Math.max(0, (responseDate.getTime() - reportedDate.getTime()) / 3_600_000);
      const ok = responseDiffHours <= rule.responseTargetHours;
      if (!ok) breached = true;
      parts.push(`Respon: ${responseDiffHours.toFixed(1)} jam (target ${rule.responseTarget})`);
    }
  }

  if (params.resolvedAt) {
    const resolvedDate = new Date(params.resolvedAt);
    if (!Number.isNaN(resolvedDate.getTime())) {
      resolutionDiffHours = Math.max(0, (resolvedDate.getTime() - reportedDate.getTime()) / 3_600_000);
      const ok = resolutionDiffHours <= rule.resolutionTargetHours;
      if (!ok) breached = true;
      parts.push(`Resolusi: ${resolutionDiffHours.toFixed(1)} jam (target ${rule.resolutionTarget})`);
    }
  }

  if (parts.length === 0) {
    return {
      recommendedStatus: null,
      responseDiffHours: null,
      resolutionDiffHours: null,
      summary: '',
    };
  }

  return {
    recommendedStatus: breached ? 'Not Achieved' : 'Achieved',
    responseDiffHours,
    resolutionDiffHours,
    summary: parts.join(' • '),
  };
}

export function deriveIssueTitle(formData: SupportTicketFormState): string {
  const directTitle = formData.issueTitle.trim();
  if (directTitle) return directTitle;

  if (formData.supportCategory === 'HUM' && formData.caseType.trim()) {
    return formData.caseType.trim();
  }

  const desc = formData.issueDescription.trim();
  if (desc) {
    const firstLine = desc.split('\n')[0].trim();
    return firstLine.length > 120 ? `${firstLine.slice(0, 117)}...` : firstLine;
  }

  return 'Support Ticket';
}

export function mapHumStatusToTicketStatus(humStatus: string): string {
  return humStatus === 'Closed' ? SupportTicketStatus.CLOSED : SupportTicketStatus.OPEN;
}

export function mapTicketStatusToHumStatus(ticketStatus?: string | null): 'Open' | 'Closed' {
  if (ticketStatus === SupportTicketStatus.CLOSED || ticketStatus === SupportTicketStatus.CANCELLED) {
    return 'Closed';
  }
  return 'Open';
}

export function formatExcelDateMDY(value?: string | null): string {
  if (!value) return '';
  const ymd = toDateInputValue(value);
  if (!ymd) return '';
  const [year, month, day] = ymd.split('-');
  return `${Number.parseInt(month, 10)}/${Number.parseInt(day, 10)}/${year}`;
}

export function formatExcelDateShort(value?: string | null): string {
  if (!value) return '';
  const ymd = toDateInputValue(value);
  if (!ymd) return '';
  const [year, month, day] = ymd.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabel = months[Number.parseInt(month, 10) - 1] || month;
  return `${day}-${monthLabel}-${year}`;
}

export function formatExcelDateTime(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${mm}/${dd}/${yy} ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

export function createInitialSupportFormState(defaultCategory: SupportCategory = 'WFC'): SupportTicketFormState {
  return {
    supportCategory: defaultCategory,
    projectName: '',
    projectId: '',
    newProjectName: '',
    poId: '',
    picClient: '',
    customer: '',
    issueTitle: '',
    issueDescription: '',
    notes: '',
    hoursSpent: '0',
    status: SupportTicketStatus.OPEN,
    startDate: '',
    endDate: '',
    reportedAt: '',
    responseAt: '',
    resolvedAt: '',
    folderAttachment: '',
    severity: defaultCategory === 'WFC' ? 'Medium' : '',
    activityCategory: '',
    requestType: '',
    rootCause: '',
    slaStatus: '',
    featureModule: '',
    caseType: '',
    refNumber: '',
    requesterInitial: '',
    responseMethod: defaultCategory === 'HUM' ? 'Remote' : '',
  };
}
