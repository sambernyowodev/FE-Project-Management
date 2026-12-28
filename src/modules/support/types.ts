import type { Schema, Entity } from '@/shared/lib/api-helpers';

export type SupportCategory = 'GENERAL' | 'WFC' | 'MOANA' | 'HUM';
export type SupportSeverity = 'Critical' | 'High' | 'Medium' | 'Low';
export type SupportSlaStatus = 'Achieved' | 'Not Achieved' | 'On Progress' | 'Closed';

export interface SupportTicketCategoryFields {
  supportCategory?: SupportCategory;
  reportedAt?: string | null;
  responseAt?: string | null;
  resolvedAt?: string | null;
  severity?: string | null;
  activityCategory?: string | null;
  requestType?: string | null;
  rootCause?: string | null;
  slaStatus?: string | null;
  featureModule?: string | null;
  caseType?: string | null;
  refNumber?: string | null;
  requesterInitial?: string | null;
  responseMethod?: string | null;
}

export type SupportTicket = Entity<'SupportTicketResponseDto'> &
  SupportTicketCategoryFields & {
    projectName?: string;
    projectId?: string;
    applicationId?: string;
    masterProjectId?: string;
    application?: {
      id: string;
      name: string;
      applicationCode?: string;
    } | null;
    masterProject?: {
      id: string;
      name: string;
      projectCode: string;
    } | null;
    assignees?: SupportTicketAssignee[];
    companyId?: string | null;
    departmentId?: string | null;
    businessOwnerId?: string | null;
    poId?: string | null;
    poNumber?: string | null;
    purchaseOrder?: { id: string; poNumber: string; poName?: string } | null;
    company?: { id: string; name: string; code: string } | null;
    department?: { id: string; name: string } | null;
    businessOwner?: { id: string; name: string; title?: string | null } | null;
  };

export type SupportTicketAssignee = Entity<'SupportTicketAssigneeResponseDto'> & {
  user?: {
    id: string;
    email: string;
    fullName: string;
    avatarUrl?: string | null;
    isActive: boolean;
  } | null;
  role?: {
    id: string;
    code: string;
    name: string;
  } | null;
};

export type CreateSupportTicketAssignee = Schema<'CreateSupportTicketAssigneeDto'>;
export type UpdateSupportTicketAssignee = Schema<'UpdateSupportTicketAssigneeDto'>;

export type CreateSupportTicket = Schema<'CreateSupportTicketDto'> &
  SupportTicketCategoryFields & {
    masterProjectId?: string | null;
    applicationId?: string | null;
    poId?: string | null;
    hoursSpent?: number;
    status?: string;
    notes?: string | null;
  };

export type UpdateSupportTicket = Partial<CreateSupportTicket> & {
  hoursSpent?: number;
  status?: string;
  notes?: string | null;
  poId?: string | null;
};

export interface SupportTicketFormState {
  supportCategory: SupportCategory;
  projectName: string;
  projectId: string;
  newProjectName: string;
  poId: string;
  picClient: string;
  customer: string;
  issueTitle: string;
  issueDescription: string;
  notes: string;
  hoursSpent: string;
  status: string;
  startDate: string;
  endDate: string;
  reportedAt: string;
  responseAt: string;
  resolvedAt: string;
  folderAttachment: string;
  severity: string;
  activityCategory: string;
  requestType: string;
  rootCause: string;
  slaStatus: string;
  featureModule: string;
  caseType: string;
  refNumber: string;
  requesterInitial: string;
  responseMethod: string;
}
