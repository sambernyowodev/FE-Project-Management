import type { Schema, Entity } from '@/shared/lib/api-helpers';

export type Project = Entity<'ProjectResponseDto'> & {
  name: string;
  description?: string;
  platform?: string;
  projectCode: string;
  applicationId?: string | null;
  application?: { id: string; name: string; code?: string; platform?: string | null } | null;
  projectId?: string | null;
  project?: { id: string; name: string; code?: string; platform?: string | null } | null;
  poId?: string;
  poNumber?: string;
  companyId?: string | null;
  departmentId?: string | null;
  businessOwnerId?: string | null;
  company?: { id: string; name: string; code: string } | null;
  department?: { id: string; name: string } | null;
  businessOwner?: { id: string; name: string; title?: string | null } | null;
  progressPct?: number;
  actualStart?: string | null;
  actualEnd?: string | null;
  actualMandays?: number;
  isBilled?: boolean;
};
export type ProjectMember = Omit<Entity<'ProjectMemberResponseDto'>, 'projectId' | 'userId' | 'roleId'> & {
  projectId: string;
  memberId: string;
  roleId: string;
  user?: {
    id: string;
    email: string;
    fullName: string;
    employeeId?: string;
    avatarUrl?: string;
  } | null;
  role?: {
    id: string;
    code: string;
    name: string;
    description?: string | null;
  } | null;
};

export type ProjectActivity = Omit<Entity<'ProjectActivityResponseDto'>, 'projectId' | 'parentId' | 'assignedToId'> & {
  projectId: string;
  parentId?: string | null;
  assignedToId?: string | null;
};

export type CreateProject = Schema<'CreateProjectDto'>;
export type UpdateProject = Partial<CreateProject>;

export type CreateProjectActivity = Schema<'CreateProjectActivityDto'>;
export type UpdateProjectActivity = Partial<CreateProjectActivity>;

// ==========================================
// Minutes of Meeting (MoM) Types
// ==========================================
export interface MoMParticipant {
  name: string;
  email?: string;
  organization?: string;
  role?: string;
  isExternal?: boolean;
  attendanceStatus: 'ATTENDED' | 'ABSENT' | 'OPTIONAL';
}

export interface MoMItem {
  id: string;
  type: 'DISCUSSION' | 'DECISION' | 'ACTION_ITEM' | 'NOTE';
  topic?: string;
  content: string;
  pic?: string;
  dueDate?: string;
  status?: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
}

export interface MoMAttachment {
  id: string;
  name: string;
  url: string;
  type?: string;
  size?: number;
  caption?: string;
  uploadedAt: string;
}

export interface ProjectMoM {
  id: string;
  projectId: string;
  title: string;
  meetingDate: string;
  location?: string | null;
  meetingLink?: string | null;
  summary?: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  participants: MoMParticipant[];
  items: MoMItem[];
  attachments: MoMAttachment[];
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type CreateProjectMoMPayload = Omit<ProjectMoM, 'id' | 'createdAt' | 'updatedAt'>;
export type UpdateProjectMoMPayload = Partial<CreateProjectMoMPayload>;

// ==========================================
// SIT & UT Test Cases Types
// ==========================================
export interface ProjectTestCase {
  id: string;
  projectId: string;
  sprintName?: string;
  crqNumber?: string;
  scenarioId: string;
  testCaseId: string;
  keyFeature: string;
  scenario: string;
  testType: 'Positive' | 'Negative';
  role?: string;
  precondition?: string;
  step: string;
  expectedResult: string;
  actualResult?: string;
  status: 'Untested' | 'Passed' | 'Failed' | 'Blocker';
  planExecutionTime?: string | null;
  actualExecutionTime?: string | null;
  sortOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export type CreateProjectTestCasePayload = Omit<ProjectTestCase, 'id' | 'createdAt' | 'updatedAt'>;
export type UpdateProjectTestCasePayload = Partial<CreateProjectTestCasePayload>;

