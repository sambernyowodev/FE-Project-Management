import type { Entity } from '@/shared/lib/api-helpers';

export type MasterApplication = Entity<'MasterApplicationResponseDto'> & {
  name: string;
  description?: string;
  platform?: string;
  isActive: boolean;
  applicationCode?: string; // Optional/legacy
  projectCode?: string; // Optional/legacy
};

export type CreateMasterApplication = {
  name: string;
  description?: string;
  platform?: string;
  isActive?: boolean;
  applicationCode?: string;
  projectCode?: string;
};

export type UpdateMasterApplication = Partial<CreateMasterApplication>;

// Backward-compatibility aliases
export type MasterProject = MasterApplication;
export type CreateMasterProject = CreateMasterApplication;
export type UpdateMasterProject = UpdateMasterApplication;
