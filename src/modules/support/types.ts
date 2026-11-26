import type { Schema, Entity } from '@/shared/lib/api-helpers';

export type SupportTicket = Entity<'SupportTicketResponseDto'> & {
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

export type CreateSupportTicket = Schema<'CreateSupportTicketDto'> & {
  masterProjectId?: string | null;
  applicationId?: string | null;
  poId?: string | null;
};
export type UpdateSupportTicket = Partial<CreateSupportTicket> & {
  hoursSpent?: number;
  status?: string;
  notes?: string;
  poId?: string | null;
};


