import { supabase } from '@/shared/api/supabase';
import type { Project, ProjectMember } from '../types';
import type { components } from '@/shared/types/api';
import type { CreateProject, UpdateProject } from '../types';
import { calculateProjectProgress, calculateProjectSchedule } from '@/shared/lib/project-calculations';
import { withAuditCreated, withAuditUpdated } from '@/shared/utils/audit';

const PROJECT_SELECT_QUERY = '*, application:master_applications!left(*), company:companies(*), department:departments(*), business_owner:business_owners(*), po_projects(po_id, purchase_orders(po_number)), project_activities(parent_id, mandays, progress_pct, start_date, end_date, actual_start, actual_end)';
const PROJECT_SELECT_QUERY_INNER_PO = '*, application:master_applications!left(*), company:companies(*), department:departments(*), business_owner:business_owners(*), po_projects!inner(po_id, purchase_orders(po_number)), project_activities(parent_id, mandays, progress_pct, start_date, end_date, actual_start, actual_end)';

const mapProject = (p: any): Project => {
  const poProject = p.po_projects && p.po_projects.length > 0 ? p.po_projects[0] : null;
  const activities = p.project_activities || [];
  const rootActivities = activities.filter((a: any) => !a.parent_id);
  const progressPct = calculateProjectProgress(rootActivities.length > 0 ? rootActivities : activities);
  const { actualStart, actualEnd } = calculateProjectSchedule(activities, p.start_date, p.end_date);
  const actualMandays = (rootActivities.length > 0 ? rootActivities : activities).reduce(
    (acc: number, curr: any) => acc + Math.round(Number(curr.mandays) || 0),
    0
  );

  const appEntity = p.application || p.project || null;
  const appId = p.application_id || p.project_id || null;

  return {
    ...p,
    id: p.id,
    applicationId: appId,
    projectId: appId,
    application: appEntity ? { id: appEntity.id, name: appEntity.name, code: appEntity.application_code || appEntity.project_code || '', platform: appEntity.platform } : null,
    project: appEntity ? { id: appEntity.id, name: appEntity.name, code: appEntity.application_code || appEntity.project_code || '', platform: appEntity.platform } : null,
    picClient: p.pic_client,
    customer: p.customer,
    picInternal: p.pic_internal,
    parentProjectId: p.parent_project_id,
    companyId: p.company_id,
    departmentId: p.department_id,
    businessOwnerId: p.business_owner_id,
    company: p.company ? { id: p.company.id, name: p.company.name, code: p.company.code } : null,
    department: p.department ? { id: p.department.id, name: p.department.name } : null,
    businessOwner: p.business_owner ? { id: p.business_owner.id, name: p.business_owner.name, title: p.business_owner.title } : null,
    totalMandays: Number(p.total_mandays || 0),
    actualMandays,
    startDate: p.start_date,
    endDate: p.end_date,
    actualStart,
    actualEnd,
    progressPct,
    repositoryLink: p.repository_link,
    timelineLink: p.timeline_link,
    remarks: p.remarks,
    timelineRemark: p.timeline_remark,
    isActive: p.is_active,
    name: p.name || appEntity?.name || 'Untitled Project',
    description: p.description ?? p.remarks ?? appEntity?.description ?? '',
    platform: appEntity?.platform || '',
    projectCode: p.project_code || appEntity?.application_code || appEntity?.project_code || `PRJ-${p.id.slice(0, 8)}`,
    isBilled: Boolean(p.is_billed),
    poId: poProject?.po_id || undefined,
    poNumber: poProject?.purchase_orders ? (Array.isArray(poProject.purchase_orders) ? poProject.purchase_orders[0]?.po_number : poProject.purchase_orders.po_number) : undefined,
    createdBy: p.created_by,
    updatedBy: p.updated_by,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  };
};

export const projectsApi = {
  getProjects: async (params?: { page?: number; perPage?: number; sort?: string; search?: string; filter?: string }): Promise<{ data: Project[]; meta?: { total: number; page: number; perPage: number; totalPages: number } }> => {
    let selectQuery = PROJECT_SELECT_QUERY;
    if (params?.filter) {
      try {
        const filters = JSON.parse(params.filter);
        if (filters.poId) {
          selectQuery = PROJECT_SELECT_QUERY_INNER_PO;
        }
      } catch {
        // fallback to default query
      }
    }

    let query = supabase.from('projects').select(selectQuery, { count: 'exact' });

    if (params?.search) {
      const term = params.search.trim();
      if (term) {
        query = query.or(`name.ilike.%${term}%,project_code.ilike.%${term}%,customer.ilike.%${term}%,remarks.ilike.%${term}%`);
      }
    }

    if (params?.filter) {
      try {
        const filters = JSON.parse(params.filter);
        Object.entries(filters).forEach(([key, val]) => {
          if (val !== undefined && val !== null && val !== '') {
            if (key === 'status') {
              query = query.eq('status', val);
            } else if (key === 'companyId') {
              query = query.eq('company_id', val);
            } else if (key === 'departmentId') {
              query = query.eq('department_id', val);
            } else if (key === 'businessOwnerId') {
              query = query.eq('business_owner_id', val);
            } else if (key === 'applicationId' || key === 'projectId') {
              if (val === 'null' || val === null) {
                query = query.is('application_id', null);
              } else {
                query = query.eq('application_id', val);
              }
            } else if (key === 'picClient') {
              query = query.ilike('pic_client', `%${val}%`);
            } else if (key === 'picInternal') {
              query = query.ilike('pic_internal', `%${val}%`);
            } else if (key === 'projectCode') {
              query = query.ilike('project_code', `%${val}%`);
            } else if (key === 'name') {
              query = query.ilike('name', `%${val}%`);
            } else if (key === 'startDate' || key === 'planSchedule') {
              if (typeof val === 'object' && val !== null) {
                const range = val as { from?: string; to?: string };
                if (range.from) query = query.gte('start_date', range.from);
                if (range.to) query = query.lte('start_date', range.to);
              } else {
                query = query.eq('start_date', val);
              }
            } else if (key === 'poId') {
              query = query.eq('po_projects.po_id', val);
            } else if (key === 'isBilled') {
              if (val === true || val === 'true') {
                query = query.eq('is_billed', true);
              } else if (val === false || val === 'false') {
                query = query.eq('is_billed', false);
              }
            }
          }
        });
      } catch (e) {
        console.error('Error parsing filter params', e);
      }
    }

    if (params?.sort) {
      const isDesc = params.sort.startsWith('-');
      const column = isDesc ? params.sort.substring(1) : params.sort;
      let dbColumn = column;
      if (column === 'projectCode') dbColumn = 'project_code';
      else if (column === 'totalMandays') dbColumn = 'total_mandays';
      else if (column === 'startDate') dbColumn = 'start_date';
      else if (column === 'endDate') dbColumn = 'end_date';

      if (column !== 'progressPct') {
        query = query.order(dbColumn, { ascending: !isDesc });
      } else {
        query = query.order('created_at', { ascending: false });
      }
    } else {
      query = query.order('created_at', { ascending: false });
    }

    const page = params?.page || 1;
    const perPage = params?.perPage || 10;
    const from = (page - 1) * perPage;
    const to = from + perPage - 1;

    const { data, count, error } = await query.range(from, to);
    if (error) throw error;

    return {
      data: (data || []).map(mapProject),
      meta: {
        total: count || 0,
        page,
        perPage,
        totalPages: Math.ceil((count || 0) / perPage)
      }
    };
  },

  getProjectById: async (id: string): Promise<Project> => {
    const { data, error } = await supabase
      .from('projects')
      .select(PROJECT_SELECT_QUERY)
      .eq('id', id)
      .single();
    if (error) throw error;
    return mapProject(data);
  },

  createProject: async (data: CreateProject & { poId?: string; companyId?: string; departmentId?: string; businessOwnerId?: string; applicationId?: string | null; projectId?: string | null; projectCode?: string; description?: string | null }): Promise<Project> => {
    const appId = data.applicationId !== undefined ? (data.applicationId || null) : (data.projectId || null);
    const payload = await withAuditCreated({
      name: data.name,
      project_code: data.projectCode || null,
      application_id: appId,
      description: data.description !== undefined ? (data.description ? data.description.trim() : null) : null,
      pic_client: data.picClient,
      customer: data.customer,
      pic_internal: data.picInternal,
      parent_project_id: data.parentProjectId,
      company_id: data.companyId || null,
      department_id: data.departmentId || null,
      business_owner_id: data.businessOwnerId || null,
      status: data.status,
      total_mandays: data.totalMandays,
      start_date: data.startDate,
      end_date: data.endDate,
      remarks: data.remarks,
      repository_link: data.repositoryLink,
      timeline_link: data.timelineLink,
      timeline_remark: data.timelineRemark,
      is_billed: data.isBilled !== undefined ? data.isBilled : false,
    });

    const { data: proj, error } = await supabase
      .from('projects')
      .insert(payload)
      .select(PROJECT_SELECT_QUERY)
      .single();
    if (error) throw error;

    if (data.poId) {
      const { error: poErr } = await supabase
        .from('po_projects')
        .insert({
          po_id: data.poId,
          project_id: proj.id,
          allocated_mandays: proj.total_mandays || 0,
        });
      if (poErr) throw poErr;

      return projectsApi.getProjectById(proj.id);
    }

    return mapProject(proj);
  },

  updateProject: async (id: string, data: UpdateProject & { poId?: string; companyId?: string; departmentId?: string; businessOwnerId?: string; applicationId?: string | null; projectId?: string | null; projectCode?: string; description?: string | null }): Promise<Project> => {
    const appId = data.applicationId !== undefined
      ? (data.applicationId || null)
      : (data.projectId !== undefined ? (data.projectId || null) : undefined);

    const payload = await withAuditUpdated({
      name: data.name !== undefined ? data.name : undefined,
      project_code: data.projectCode !== undefined ? data.projectCode : undefined,
      application_id: appId,
      description: data.description !== undefined ? (data.description ? data.description.trim() : null) : undefined,
      pic_client: data.picClient,
      customer: data.customer,
      pic_internal: data.picInternal,
      parent_project_id: data.parentProjectId,
      company_id: data.companyId !== undefined ? (data.companyId || null) : undefined,
      department_id: data.departmentId !== undefined ? (data.departmentId || null) : undefined,
      business_owner_id: data.businessOwnerId !== undefined ? (data.businessOwnerId || null) : undefined,
      status: data.status,
      total_mandays: data.totalMandays,
      start_date: data.startDate,
      end_date: data.endDate,
      remarks: data.remarks,
      repository_link: data.repositoryLink,
      timeline_link: data.timelineLink,
      timeline_remark: data.timelineRemark,
      is_billed: data.isBilled !== undefined ? data.isBilled : undefined,
    });

    const { data: proj, error } = await supabase
      .from('projects')
      .update(payload)
      .eq('id', id)
      .select(PROJECT_SELECT_QUERY)
      .single();
    if (error) throw error;

    // Preserve existing remarks if keeping the same PO
    const { data: existingPoLink } = await supabase
      .from('po_projects')
      .select('po_id, remarks')
      .eq('project_id', id)
      .maybeSingle();

    const preservedRemarks = existingPoLink && existingPoLink.po_id === data.poId
      ? existingPoLink.remarks
      : null;

    // Delete existing PO project relationship
    const { error: delErr } = await supabase
      .from('po_projects')
      .delete()
      .eq('project_id', id);
    if (delErr) throw delErr;

    if (data.poId) {
      const { error: poErr } = await supabase
        .from('po_projects')
        .insert({
          po_id: data.poId,
          project_id: id,
          allocated_mandays: proj.total_mandays || 0,
          remarks: preservedRemarks,
        });
      if (poErr) throw poErr;

      return projectsApi.getProjectById(id);
    }

    return mapProject(proj);
  },

  deleteProject: async (id: string): Promise<void> => {
    const { error } = await supabase.from('projects').delete().eq('id', id);
    if (error) throw error;
  },

  getProjectMembers: async (projectId: string): Promise<ProjectMember[]> => {
    const { data, error } = await supabase
      .from('project_members')
      .select('*, user:members(*), role:roles(*)')
      .eq('project_id', projectId);
    if (error) throw error;
    return (data || []).map((m: any) => ({
      ...m,
      projectId: m.project_id,
      memberId: m.member_id,
      roleId: m.role_id,
      assignedMandays: Number(m.assigned_mandays),
      actualMandays: Number(m.actual_mandays),
      isActive: m.is_active,
      joinedAt: m.joined_at,
      user: m.user ? {
        id: m.user.id,
        email: m.user.email,
        fullName: m.user.full_name,
        employeeId: m.user.employee_id,
        avatarUrl: m.user.avatar_url,
        isActive: m.user.is_active,
      } : undefined,
      role: m.role,
    })) as any;
  },

  addProjectMember: async (projectId: string, data: components['schemas']['AddProjectMemberDto']): Promise<ProjectMember> => {
    const payload = await withAuditCreated({
      project_id: projectId,
      member_id: data.userId as any,
      role_id: data.roleId as any,
      assigned_mandays: data.assignedMandays || 0,
    });
    const { data: member, error } = await supabase
      .from('project_members')
      .insert(payload)
      .select('*, user:members(*), role:roles(*)')
      .single();
    if (error) throw error;

    return {
      ...member,
      projectId: member.project_id,
      memberId: member.member_id,
      roleId: member.role_id,
      assignedMandays: Number(member.assigned_mandays),
      actualMandays: Number(member.actual_mandays),
      isActive: member.is_active,
      joinedAt: member.joined_at,
      user: member.user ? {
        id: member.user.id,
        email: member.user.email,
        fullName: member.user.full_name,
        employeeId: member.user.employee_id,
        avatarUrl: member.user.avatar_url,
        isActive: member.user.is_active,
      } : undefined,
      role: member.role,
    } as any;
  },

  removeProjectMember: async (projectId: string, memberId: string): Promise<void> => {
    const { error } = await supabase
      .from('project_members')
      .delete()
      .eq('project_id', projectId)
      .eq('id', memberId);
    if (error) throw error;
  },

  ensureResourcesInProject: async (
    projectId: string,
    resourceNames: string[],
    resourceRoles: Record<string, string> = {}
  ): Promise<Map<string, string>> => {
    const resourceMap = new Map<string, string>();
    const cleanedNames = Array.from(new Set(resourceNames.map(n => n.trim()).filter(Boolean)));
    if (cleanedNames.length === 0) return resourceMap;

    // 1. Get all roles from DB for name/code resolution
    const { data: allRoles } = await supabase.from('roles').select('id, code, name');
    const rolesList = allRoles || [];

    const findRoleId = (roleName?: string): string | undefined => {
      if (!roleName) {
        const fallback = rolesList.find(r => r.code === 'DEV_BE') || rolesList[0];
        return fallback?.id;
      }
      const normalized = roleName.trim().toLowerCase();
      const matched = rolesList.find(r =>
        r.code.toLowerCase() === normalized ||
        r.name.toLowerCase() === normalized ||
        r.name.toLowerCase().includes(normalized) ||
        normalized.includes(r.name.toLowerCase())
      );
      if (matched) return matched.id;
      const fallback = rolesList.find(r => r.code === 'DEV_BE') || rolesList[0];
      return fallback?.id;
    };

    // 2. Get current project members
    const existingMembers = await projectsApi.getProjectMembers(projectId);
    existingMembers.forEach(m => {
      if (m.user?.fullName) resourceMap.set(m.user.fullName.toLowerCase(), m.memberId);
      if (m.user?.email) resourceMap.set(m.user.email.toLowerCase(), m.memberId);
      if (m.user?.employeeId) resourceMap.set(m.user.employeeId.toLowerCase(), m.memberId);
      if (m.memberId) resourceMap.set(m.memberId.toLowerCase(), m.memberId);
    });

    // Determine missing names or names that need role sync
    for (const name of cleanedNames) {
      const lowerName = name.toLowerCase();
      const targetRoleName = resourceRoles[lowerName];
      const targetRoleId = findRoleId(targetRoleName);

      try {
        let userId = resourceMap.get(lowerName);

        if (!userId) {
          // Search in master members table
          const { data: globalMembers } = await supabase
            .from('members')
            .select('id, full_name, email, employee_id')
            .or(`full_name.ilike.%${name}%,employee_id.ilike.%${name}%`)
            .limit(1);

          userId = globalMembers?.[0]?.id;

          // If not found in master members table, create new member user
          if (!userId) {
            const empId = `EMP-${name.toUpperCase().replace(/[^A-Z0-9]/g, '')}`.slice(0, 50);
            const email = `${name.toLowerCase().replace(/[^a-z0-9]/g, '')}@mii.co.id`;

            const memberPayload = await withAuditCreated({
              full_name: name,
              email: email,
              employee_id: empId,
              is_active: true
            });
            const { data: newMember, error: createErr } = await supabase
              .from('members')
              .insert(memberPayload)
              .select('id')
              .single();

            if (!createErr && newMember) {
              userId = newMember.id;
            }
          }
        }

        // Upsert user into project_members with correct roleId
        if (userId && targetRoleId) {
          const { data: existingPm } = await supabase
            .from('project_members')
            .select('id, role_id')
            .eq('project_id', projectId)
            .eq('member_id', userId)
            .maybeSingle();

          if (!existingPm) {
            const pmPayload = await withAuditCreated({
              project_id: projectId,
              member_id: userId,
              role_id: targetRoleId,
              assigned_mandays: 0
            });
            await supabase
              .from('project_members')
              .insert(pmPayload);
          } else if (existingPm.role_id !== targetRoleId && targetRoleName) {
            // Update role if explicitly provided in Excel
            const pmUpdate = await withAuditUpdated({ role_id: targetRoleId });
            await supabase
              .from('project_members')
              .update(pmUpdate)
              .eq('id', existingPm.id);
          }

          resourceMap.set(lowerName, userId);
        }
      } catch (err) {
        console.error(`Failed to ensure resource "${name}" in project:`, err);
      }
    }

    return resourceMap;
  }
};
