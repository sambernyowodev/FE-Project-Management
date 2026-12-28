import type { SupportCategory, SupportSeverity } from './types';

export interface SupportCategoryMeta {
  value: SupportCategory;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  cardActiveClass: string;
}

export const SUPPORT_CATEGORY_OPTIONS: SupportCategoryMeta[] = [
  {
    value: 'WFC',
    label: 'WFC Support',
    shortLabel: 'WFC',
    description: 'Workforce Collaboration: tanggal, Request Type, Severity, SLA, Root Cause & RCA.',
    badgeClass: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25',
    cardActiveClass: 'border-rose-500 bg-rose-500/5 ring-2 ring-rose-500/20',
  },
  {
    value: 'MOANA',
    label: 'Moana Support',
    shortLabel: 'Moana',
    description: 'Tracking DateTime, Feature, Monitoring / Availability Check & auto SLA.',
    badgeClass: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/25',
    cardActiveClass: 'border-blue-500 bg-blue-500/5 ring-2 ring-blue-500/20',
  },
  {
    value: 'HUM',
    label: 'HUM Support',
    shortLabel: 'HUM',
    description: 'Case Type, Ref #, Initial (Req/Cons), Response Method & solusi.',
    badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    cardActiveClass: 'border-emerald-500 bg-emerald-500/5 ring-2 ring-emerald-500/20',
  },
];

export const GENERAL_CATEGORY_META: SupportCategoryMeta = {
  value: 'GENERAL',
  label: 'General (Legacy)',
  shortLabel: 'General',
  description: 'Tiket existing production sebelum pembagian kategori WFC, Moana, dan HUM.',
  badgeClass: 'bg-surface-container-high text-secondary border-outline-variant',
  cardActiveClass: 'border-primary bg-primary/5 ring-2 ring-primary/20',
};

export const ALL_SUPPORT_CATEGORY_META: Record<SupportCategory, SupportCategoryMeta> = {
  GENERAL: GENERAL_CATEGORY_META,
  WFC: SUPPORT_CATEGORY_OPTIONS[0],
  MOANA: SUPPORT_CATEGORY_OPTIONS[1],
  HUM: SUPPORT_CATEGORY_OPTIONS[2],
};

export interface SlaRule {
  severity: SupportSeverity;
  description: string;
  responseTarget: string;
  resolutionTarget: string;
  fixingTarget: string;
  responseTargetHours: number;
  resolutionTargetHours: number;
  badgeClass: string;
}

export const SLA_RULES: SlaRule[] = [
  {
    severity: 'Critical',
    description: 'A critical incident that affects a large number of users in production.',
    responseTarget: '≤ 1 hour',
    resolutionTarget: '≤ 2 hour',
    fixingTarget: '≤ 1 day',
    responseTargetHours: 1,
    resolutionTargetHours: 2,
    badgeClass: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  },
  {
    severity: 'High',
    description: 'Significant service degradation, broken core functions where productivity is heavily impacted.',
    responseTarget: '≤ 2 hour',
    resolutionTarget: '≤ 4 hour',
    fixingTarget: '≤ 3 days',
    responseTargetHours: 2,
    resolutionTargetHours: 4,
    badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
  },
  {
    severity: 'Medium',
    description: 'Partial or non-critical issue, minor function impacted, or single-user glitch where the core service remains usable.',
    responseTarget: '≤ 3 hour',
    resolutionTarget: '≤ 8 hour',
    fixingTarget: '≤ 1 week',
    responseTargetHours: 3,
    resolutionTargetHours: 8,
    badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
  },
  {
    severity: 'Low',
    description: 'Cosmetic issues, typos, misaligned UI elements, minor bugs, or informational requests with minimal-to-zero operational impact.',
    responseTarget: '≤ 4 hour',
    resolutionTarget: '≤ 1 day',
    fixingTarget: '≤ 2 weeks',
    responseTargetHours: 4,
    resolutionTargetHours: 24,
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
];

export const SLA_RULE_MAP: Record<string, SlaRule> = Object.fromEntries(
  SLA_RULES.map((rule) => [rule.severity.toLowerCase(), rule])
);

export const WFC_ACTIVITY_CATEGORIES = [
  'Troubleshoot/Issue',
  'Service Request/Minor Change',
  'Maintenance Platform/Infra',
];

export const WFC_REQUEST_TYPES = [
  'Service Request',
  'Trouble',
  'Availability Check',
];

export const MOANA_ACTIVITY_CATEGORIES = [
  'Monitoring',
  'Fixing Logic',
  'Service Request',
  'Availability Check',
];

export const ROOT_CAUSE_SUGGESTIONS = [
  'Misconfiguration',
  'Configuration',
  'Fixing Logic',
  'Monitoring',
  'End-user Network',
  'None',
];

export const SLA_STATUS_OPTIONS = [
  'Achieved',
  'Not Achieved',
  'On Progress',
  'Closed',
];

export const MOANA_FEATURE_SUGGESTIONS = [
  'Homepage',
  'Leader Dashboard',
  'MyHappyWork',
  'Attendance',
  'Leave',
  'Overtime',
  'Flexi Office',
  'Colleagues',
  'E-Correspondence',
  'Statement Letter',
  'Banner Homepage',
  'Asuransi Plafond',
  'Bantuan Nikah',
  'Change Password',
];

export const HUM_CASE_TYPE_SUGGESTIONS = [
  'HK Tablespace usage',
  'Cek Empty table menu assignment',
  'Cek user (error login)',
  'Cek Block Unblock',
  'Add Indexing for table',
  'Cek MSISDN (User data)',
];

export const HUM_RESPONSE_METHODS = [
  'Remote',
  'Onsite',
  'Phone / Call',
  'Chat / Email',
];

export const MOANA_MORNING_CHECK_PRESET = {
  activityCategory: 'Availability Check',
  severity: 'Low',
  rootCause: 'None',
  slaStatus: 'Closed',
  hoursSpent: '1',
  featureModule: 'Homepage, Attendance, Colleagues, Leave, Overtime, E-Correspondence',
  issueTitle: 'Moana Morning Check',
  issueDescription: 'Moana Morning Check',
  picClient: 'None',
  status: 'CLOSED',
} as const;
