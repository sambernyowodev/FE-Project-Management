import { supabase } from '@/shared/api/supabase';
import type { ProjectActivity, CreateProjectActivity, UpdateProjectActivity } from '../types';
import { withAuditCreated, withAuditUpdated, getCurrentUserId } from '@/shared/utils/audit';
import { calculateCalendarDays } from '@/shared/lib/project-calculations';

const mapActivity = (a: any): ProjectActivity => ({
  ...a,
  id: a.id,
  projectId: a.project_id,
  parentId: a.parent_id,
  activityName: a.activity_name,
  subFeature: a.sub_feature ?? '',
  durationDays: (a.start_date && a.end_date)
    ? calculateCalendarDays(a.start_date, a.end_date)
    : (a.duration_days ?? 0),
  startDate: a.start_date,
  endDate: a.end_date,
  actualStart: a.actual_start || a.start_date || null,
  actualEnd: a.actual_end || a.end_date || null,
  progressPct: Number(a.progress_pct),
  assignedToId: a.assigned_to,
  sortOrder: a.sort_order,
  isMilestone: a.is_milestone,
  assignedTo: a.assignedTo ? {
    id: a.assignedTo.id,
    email: a.assignedTo.email,
    fullName: a.assignedTo.full_name,
    employeeId: a.assignedTo.employee_id,
    avatarUrl: a.assignedTo.avatar_url,
    isActive: a.assignedTo.is_active,
  } : undefined,
});

export const projectActivitiesApi = {
  getActivitiesByProject: async (projectId: string): Promise<ProjectActivity[]> => {
    const { data, error } = await supabase
      .from('project_activities')
      .select('*, assignedTo:members(*)')
      .eq('project_id', projectId)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    return (data || []).map(mapActivity);
  },

  createActivity: async (data: CreateProjectActivity): Promise<ProjectActivity> => {
    const rawPayload: any = {
      project_id: data.projectId,
      parent_id: data.parentId || null,
      activity_name: data.activityName,
      description: data.description || null,
      feature: data.feature || null,
      sub_feature: data.subFeature || null,
      details: data.details || null,
      duration_days: data.durationDays ?? 0,
      mandays: data.mandays || 0,
      start_date: data.startDate || null,
      end_date: data.endDate || null,
      actual_start: data.actualStart || data.startDate || null,
      actual_end: data.actualEnd || data.endDate || null,
      progress_pct: data.progressPct || 0,
      phase: data.phase,
      assigned_to: data.assignedToId || null,
      sort_order: data.sortOrder || 0,
      is_milestone: data.isMilestone || false,
    };
    const payload = await withAuditCreated(rawPayload);

    const { data: act, error } = await supabase
      .from('project_activities')
      .insert(payload)
      .select('*, assignedTo:members(*)')
      .single();
    if (error) throw error;

    return mapActivity(act);
  },

  updateActivity: async (id: string, data: UpdateProjectActivity): Promise<ProjectActivity> => {
    const rawPayload: any = {
      project_id: data.projectId,
      parent_id: data.parentId !== undefined ? (data.parentId || null) : undefined,
      activity_name: data.activityName,
      description: data.description !== undefined ? (data.description || null) : undefined,
      feature: data.feature !== undefined ? (data.feature || null) : undefined,
      sub_feature: data.subFeature !== undefined ? (data.subFeature || null) : undefined,
      details: data.details !== undefined ? (data.details || null) : undefined,
      mandays: data.mandays,
      start_date: data.startDate !== undefined ? (data.startDate || null) : undefined,
      end_date: data.endDate !== undefined ? (data.endDate || null) : undefined,
      actual_start: data.actualStart !== undefined ? (data.actualStart || null) : undefined,
      actual_end: data.actualEnd !== undefined ? (data.actualEnd || null) : undefined,
      progress_pct: data.progressPct,
      phase: data.phase,
      assigned_to: data.assignedToId !== undefined ? (data.assignedToId || null) : undefined,
      sort_order: data.sortOrder,
      is_milestone: data.isMilestone,
    };
    if (data.durationDays !== undefined) {
      rawPayload.duration_days = data.durationDays;
    }
    const payload = await withAuditUpdated(rawPayload);

    const { data: act, error } = await supabase
      .from('project_activities')
      .update(payload)
      .eq('id', id)
      .select('*, assignedTo:members(*)')
      .single();
    if (error) throw error;

    return mapActivity(act);
  },

  deleteActivity: async (id: string): Promise<void> => {
    const { error } = await supabase.from('project_activities').delete().eq('id', id);
    if (error) throw error;
  },

  updateActivityProgress: async (id: string, progressPct: number): Promise<ProjectActivity> => {
    const payload = await withAuditUpdated({
      progress_pct: progressPct
    });

    const { data: act, error } = await supabase
      .from('project_activities')
      .update(payload)
      .eq('id', id)
      .select('*, assignedTo:members(*)')
      .single();
    if (error) throw error;

    return mapActivity(act);
  },

  bulkCreateActivities: async (activities: CreateProjectActivity[]): Promise<ProjectActivity[]> => {
    const currentUserId = await getCurrentUserId();
    const payload = activities.map(data => ({
      project_id: data.projectId,
      parent_id: data.parentId || null,
      activity_name: data.activityName,
      description: data.description || null,
      feature: data.feature || null,
      sub_feature: data.subFeature || null,
      details: data.details || null,
      mandays: data.mandays || 0,
      start_date: data.startDate || null,
      end_date: data.endDate || null,
      actual_start: data.actualStart || data.startDate || null,
      actual_end: data.actualEnd || data.endDate || null,
      progress_pct: data.progressPct || 0,
      phase: data.phase || 'DEVELOPMENT',
      assigned_to: data.assignedToId || null,
      sort_order: data.sortOrder || 0,
      is_milestone: data.isMilestone || false,
      created_by: currentUserId,
      updated_by: currentUserId,
    }));

    const { data, error } = await supabase
      .from('project_activities')
      .insert(payload)
      .select('*, assignedTo:members(*)');

    if (error) throw error;

    return (data || []).map(mapActivity);
  },

  bulkUpdateActivities: async (updates: { id: string; data: UpdateProjectActivity }[]): Promise<void> => {
    for (const item of updates) {
      await projectActivitiesApi.updateActivity(item.id, item.data);
    }
  },

  deleteAllProjectActivities: async (projectId: string): Promise<void> => {
    const { error } = await supabase
      .from('project_activities')
      .delete()
      .eq('project_id', projectId);
    if (error) throw error;
  }
};
