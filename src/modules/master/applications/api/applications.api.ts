import { supabase } from '@/shared/api/supabase';
import type { MasterApplication, CreateMasterApplication, UpdateMasterApplication } from '../types';
import { withAuditCreated, withAuditUpdated } from '@/shared/utils/audit';

const mapMasterApplication = (p: any): MasterApplication => ({
  id: p.id,
  name: p.name,
  description: p.description || '',
  platform: p.platform || '',
  isActive: p.is_active ?? true,
  applicationCode: p.application_code || p.project_code || undefined,
  projectCode: p.application_code || p.project_code || undefined,
  createdAt: p.created_at,
  updatedAt: p.updated_at,
  createdBy: p.created_by,
  updatedBy: p.updated_by,
} as any);

export const masterApplicationsApi = {
  getMasterApplications: async (params?: {
    page?: number;
    perPage?: number;
    sort?: string;
    search?: string;
    filter?: string;
  }): Promise<{
    data: MasterApplication[];
    meta?: { total: number; page: number; perPage: number; totalPages: number };
  }> => {
    let query = supabase
      .from('master_applications')
      .select('*', { count: 'exact' });

    if (params?.search) {
      query = query.or(`name.ilike.%${params.search}%,description.ilike.%${params.search}%,platform.ilike.%${params.search}%`);
    }

    if (params?.filter) {
      try {
        const filters = JSON.parse(params.filter);
        Object.entries(filters).forEach(([key, val]) => {
          if (val !== undefined && val !== null && val !== '') {
            if (key === 'isActive') {
              query = query.eq('is_active', val === 'true' || val === true);
            } else if (key === 'name') {
              query = query.ilike('name', `%${val}%`);
            } else if (key === 'platform') {
              query = query.ilike('platform', `%${val}%`);
            }
          }
        });
      } catch (e) {
        console.error('Error parsing filter params', e);
      }
    }

    if (params?.sort) {
      const isDesc = params.sort.startsWith('-');
      const col = isDesc ? params.sort.substring(1) : params.sort;
      const dbCol = col === 'isActive' ? 'is_active' : col;
      query = query.order(dbCol, { ascending: !isDesc });
    } else {
      query = query.order('name', { ascending: true });
    }

    const page = params?.page || 1;
    const perPage = params?.perPage || 10;
    
    const from = (page - 1) * perPage;
    const to = from + perPage - 1;
    query = query.range(from, to);

    const { data, error, count } = await query;
    if (error) throw error;

    const total = count || 0;
    const totalPages = Math.ceil(total / perPage);

    return {
      data: (data || []).map(mapMasterApplication),
      meta: {
        total,
        page,
        perPage,
        totalPages
      }
    };
  },

  getMasterApplicationById: async (id: string): Promise<MasterApplication> => {
    const { data, error } = await supabase
      .from('master_applications')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return mapMasterApplication(data);
  },

  createMasterApplication: async (data: CreateMasterApplication): Promise<MasterApplication> => {
    const payload = await withAuditCreated({
      name: data.name,
      description: data.description,
      platform: data.platform,
      is_active: data.isActive !== undefined ? data.isActive : true,
    });

    const { data: newApp, error } = await supabase
      .from('master_applications')
      .insert(payload)
      .select()
      .single();

    if (error) throw error;
    return mapMasterApplication(newApp);
  },

  updateMasterApplication: async (id: string, data: UpdateMasterApplication): Promise<MasterApplication> => {
    const rawUpdatePayload: any = {
      name: data.name,
      description: data.description,
      platform: data.platform,
    };

    if (data.isActive !== undefined) {
      rawUpdatePayload.is_active = data.isActive;
    }

    const updatePayload = await withAuditUpdated(rawUpdatePayload);

    const { data: updatedApp, error } = await supabase
      .from('master_applications')
      .update(updatePayload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return mapMasterApplication(updatedApp);
  },

  deleteMasterApplication: async (id: string): Promise<void> => {
    const { error } = await supabase
      .from('master_applications')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },

  // Aliases for backward compatibility
  getMasterProjects: (params?: any) => masterApplicationsApi.getMasterApplications(params),
  getMasterProjectById: (id: string) => masterApplicationsApi.getMasterApplicationById(id),
  createMasterProject: (data: any) => masterApplicationsApi.createMasterApplication(data),
  updateMasterProject: (id: string, data: any) => masterApplicationsApi.updateMasterApplication(id, data),
  deleteMasterProject: (id: string) => masterApplicationsApi.deleteMasterApplication(id),
};

export const masterProjectsApi = masterApplicationsApi;
