import { supabase } from '@/shared/api/supabase';
import type {
  ProjectMoM,
  CreateProjectMoMPayload,
  UpdateProjectMoMPayload,
  MoMParticipant,
  MoMItem,
  MoMAttachment,
} from '../types';
import { withAuditCreated, withAuditUpdated } from '@/shared/utils/audit';

interface ProjectMoMRow {
  id: string;
  project_id: string;
  title: string;
  meeting_date: string;
  location?: string | null;
  meeting_link?: string | null;
  summary?: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  participants: MoMParticipant[];
  items: MoMItem[];
  attachments: MoMAttachment[];
  created_by?: string;
  created_at: string;
  updated_at: string;
}

const mapMoM = (row: ProjectMoMRow): ProjectMoM => ({
  id: row.id,
  projectId: row.project_id,
  title: row.title,
  meetingDate: row.meeting_date,
  location: row.location,
  meetingLink: row.meeting_link,
  summary: row.summary,
  status: row.status || 'PUBLISHED',
  participants: Array.isArray(row.participants) ? row.participants : [],
  items: Array.isArray(row.items) ? row.items : [],
  attachments: Array.isArray(row.attachments) ? row.attachments : [],
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const projectMoMsApi = {
  getMoMsByProject: async (projectId: string): Promise<ProjectMoM[]> => {
    const { data, error } = await supabase
      .from('project_moms')
      .select('*')
      .eq('project_id', projectId)
      .order('meeting_date', { ascending: false });

    if (error) throw error;
    return (data || []).map(mapMoM);
  },

  getMoMById: async (id: string): Promise<ProjectMoM> => {
    const { data, error } = await supabase
      .from('project_moms')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return mapMoM(data);
  },

  createMoM: async (payload: CreateProjectMoMPayload): Promise<ProjectMoM> => {
    const rawPayload: Record<string, unknown> = {
      project_id: payload.projectId,
      title: payload.title,
      meeting_date: payload.meetingDate,
      location: payload.location || null,
      meeting_link: payload.meetingLink || null,
      summary: payload.summary || null,
      status: payload.status || 'PUBLISHED',
      participants: payload.participants || [],
      items: payload.items || [],
      attachments: (payload.attachments || []).slice(0, 1),
    };

    const audited = await withAuditCreated(rawPayload);
    const { data, error } = await supabase
      .from('project_moms')
      .insert(audited)
      .select()
      .single();

    if (error) throw error;
    return mapMoM(data);
  },

  updateMoM: async (id: string, payload: UpdateProjectMoMPayload): Promise<ProjectMoM> => {
    const rawPayload: Record<string, unknown> = {};
    if (payload.title !== undefined) rawPayload.title = payload.title;
    if (payload.meetingDate !== undefined) rawPayload.meeting_date = payload.meetingDate;
    if (payload.location !== undefined) rawPayload.location = payload.location;
    if (payload.meetingLink !== undefined) rawPayload.meeting_link = payload.meetingLink;
    if (payload.summary !== undefined) rawPayload.summary = payload.summary;
    if (payload.status !== undefined) rawPayload.status = payload.status;
    if (payload.participants !== undefined) rawPayload.participants = payload.participants;
    if (payload.items !== undefined) rawPayload.items = payload.items;
    if (payload.attachments !== undefined) rawPayload.attachments = (payload.attachments || []).slice(0, 1);

    const audited = await withAuditUpdated(rawPayload);
    const { data, error } = await supabase
      .from('project_moms')
      .update(audited)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return mapMoM(data);
  },

  deleteMoM: async (id: string): Promise<void> => {
    const { error } = await supabase
      .from('project_moms')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },
};
