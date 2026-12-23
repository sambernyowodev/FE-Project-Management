import type { Entity } from '@/shared/lib/api-helpers';

export type PurchaseOrder = Omit<Entity<'PurchaseOrderResponseDto'>, 'status'> & {
  status?: string;
  companyId?: string | null;
  departmentId?: string | null;
  company?: {
    id: string;
    code: string;
    name: string;
  };
  department?: {
    id: string;
    name: string;
  };
  allocatedMandays: number;
  remainingMandays: number;
  usedMandays: number;
  usedProjectMandays: number;
  usedSupportMandays: number;
  remainingUsedMandays: number;
  poProjects?: Array<{
    id: string;
    poId: string;
    projectId: string;
    allocatedMandays: number;
    actualMandays: number;
    progressPct: number;
    remarks: string | null;
    project?: {
      id: string;
      name?: string;
      status?: string;
      project?: {
        name: string;
      };
    };
  }>;
  supportTickets?: Array<{
    id: string;
    ticketCode: string;
    issueTitle: string;
    status: string;
    hoursSpent: number;
    mandaysSpent: number;
    applicationName?: string;
  }>;
};

