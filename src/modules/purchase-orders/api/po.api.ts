import { supabase } from '@/shared/api/supabase';
import type { PurchaseOrder } from '../types';
import { withAuditCreated, withAuditUpdated } from '@/shared/utils/audit';
import { calculateProjectProgress } from '@/shared/lib/project-calculations';

interface RawActivityRow {
  parent_id: string | null;
  mandays: number | string | null;
  progress_pct: number | string | null;
}

interface RawPOProjectRow {
  id: string;
  po_id: string;
  project_id: string;
  allocated_mandays: number | string | null;
  remarks: string | null;
  projects?: {
    id: string;
    name?: string | null;
    status?: string | null;
    application?: { name?: string | null } | null;
    master_projects?: { name?: string | null } | null;
    project_activities?: RawActivityRow[] | null;
  } | null;
}

interface RawSupportTicketRow {
  id: string;
  ticket_code: string;
  issue_title: string;
  status: string;
  hours_spent: number | string | null;
  mandays_spent: number | string | null;
  application?: { name?: string | null } | null;
}

interface RawPurchaseOrderRow {
  id: string;
  po_number: string;
  po_name: string;
  company_id: string | null;
  department_id: string | null;
  customer: string;
  description: string | null;
  total_mandays: number | string | null;
  total_amount: number | string | null;
  start_date: string | null;
  end_date: string | null;
  remarks: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  companies?: { id: string; code: string; name: string } | null;
  departments?: { id: string; name: string } | null;
  po_projects?: RawPOProjectRow[] | null;
  support_tickets?: RawSupportTicketRow[] | null;
}

interface RawUnassignedProjectRow {
  id: string;
  name: string | null;
  total_mandays: number | string | null;
  application?: { name?: string | null } | Array<{ name?: string | null }> | null;
}

interface RawPOMemberRow {
  id: string;
  po_id: string;
  project_member_id: string;
  role_id: string;
  actual_mandays: number | string | null;
  actual_hours: number | string | null;
  rate_per_manday: number | string | null;
  total_cost: number | string | null;
  start_date: string | null;
  end_date: string | null;
  is_billable: boolean;
  roles?: { id: string; code: string; name: string } | null;
  project_members?: {
    id: string;
    members?: { id: string; full_name: string; email: string } | null;
  } | null;
}

export interface UnassignedProjectOption {
  id: string;
  totalMandays: number;
  project: {
    name: string;
  };
}

export interface POMemberSummary {
  id: string;
  poId: string;
  projectMemberId: string;
  roleId: string;
  actualMandays: number;
  actualHours: number;
  ratePerManday: number;
  totalCost: number;
  startDate: string | null;
  endDate: string | null;
  isBillable: boolean;
  role?: { id: string; code: string; name: string };
  projectMember?: {
    id: string;
    member?: { id: string; fullName: string; email: string };
  };
}

const PO_SELECT_QUERY =
  '*, companies(*), departments(*), po_projects(*, projects(*, application:master_applications!left(name), project_activities(parent_id, mandays, progress_pct))), support_tickets(id, ticket_code, issue_title, status, hours_spent, mandays_spent, application:master_applications!left(name))';

const SORT_COLUMN_MAP: Record<string, string> = {
  poName: 'po_name',
  poNumber: 'po_number',
  totalMandays: 'total_mandays',
  totalAmount: 'total_amount',
};

function resolveApplicationName(app: RawUnassignedProjectRow['application']): string | null {
  if (!app) return null;
  if (Array.isArray(app)) return app[0]?.name ?? null;
  return app.name ?? null;
}

const mapPO = (p: RawPurchaseOrderRow): PurchaseOrder => {
  const rawPoProjects = p.po_projects ?? [];
  const allocatedMandays = rawPoProjects.reduce(
    (sum, pop) => sum + Number(pop.allocated_mandays || 0),
    0
  );
  const totalMandays = Number(p.total_mandays || 0);

  const poProjects = rawPoProjects.map((pop) => {
    const activities = pop.projects?.project_activities ?? [];
    const rootActivities = activities.filter((a) => !a.parent_id);
    const targetActivities = rootActivities.length > 0 ? rootActivities : activities;
    const actualMandays = targetActivities.reduce(
      (sum, act) => sum + Math.round(Number(act.mandays) || 0),
      0
    );
    const progressPct = calculateProjectProgress(
      targetActivities.map((a) => ({
        parent_id: a.parent_id,
        mandays: Number(a.mandays) || 0,
        progress_pct: Number(a.progress_pct) || 0,
      }))
    );

    return {
      id: pop.id,
      poId: pop.po_id,
      projectId: pop.project_id,
      allocatedMandays: Number(pop.allocated_mandays || 0),
      actualMandays,
      progressPct,
      remarks: pop.remarks || '',
      project: pop.projects
        ? {
            id: pop.projects.id,
            name: pop.projects.name ?? undefined,
            status: pop.projects.status ?? undefined,
            project: {
              name:
                pop.projects.name ||
                pop.projects.application?.name ||
                pop.projects.master_projects?.name ||
                '',
            },
          }
        : undefined,
    };
  });

  const supportTickets = (p.support_tickets ?? []).map((t) => {
    const hoursSpent = Number(t.hours_spent || 0);
    const mandaysSpent = Number(t.mandays_spent || hoursSpent / 8);
    return {
      id: t.id,
      ticketCode: t.ticket_code,
      issueTitle: t.issue_title,
      status: t.status,
      hoursSpent,
      mandaysSpent: Number(mandaysSpent.toFixed(2)),
      applicationName: t.application?.name || 'No Application',
    };
  });

  const usedProjectMandays = poProjects.reduce((sum, item) => sum + Number(item.actualMandays || 0), 0);
  const usedSupportMandays = Number(
    supportTickets.reduce((sum, item) => sum + Number(item.mandaysSpent || 0), 0).toFixed(2)
  );
  const usedMandays = Number((usedProjectMandays + usedSupportMandays).toFixed(2));
  const remainingUsedMandays = Number((totalMandays - usedMandays).toFixed(2));

  return {
    id: p.id,
    poNumber: p.po_number,
    poName: p.po_name,
    companyId: p.company_id,
    departmentId: p.department_id,
    company: p.companies
      ? { id: p.companies.id, code: p.companies.code, name: p.companies.name }
      : undefined,
    department: p.departments
      ? { id: p.departments.id, name: p.departments.name }
      : undefined,
    customer: p.companies?.name || p.customer,
    description: p.description || '',
    totalMandays,
    totalAmount: Number(p.total_amount || 0),
    startDate: p.start_date,
    endDate: p.end_date,
    remarks: p.remarks || '',
    isActive: p.is_active,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
    deletedAt: p.deleted_at,
    createdBy: p.created_by ?? undefined,
    updatedBy: p.updated_by ?? undefined,
    allocatedMandays,
    remainingMandays: totalMandays - allocatedMandays,
    usedMandays,
    usedProjectMandays,
    usedSupportMandays,
    remainingUsedMandays,
    poProjects,
    supportTickets,
  };
};

export const poApi = {
  getPurchaseOrders: async (params?: {
    page?: number;
    perPage?: number;
    sort?: string;
    search?: string;
    filter?: string;
  }): Promise<{
    data: PurchaseOrder[];
    meta?: { total: number; page: number; perPage: number; totalPages: number };
  }> => {
    let query = supabase
      .from('purchase_orders')
      .select(PO_SELECT_QUERY, { count: 'exact' });

    if (params?.search) {
      query = query.or(`po_name.ilike.%${params.search}%,po_number.ilike.%${params.search}%`);
    }

    if (params?.filter) {
      try {
        const filters = JSON.parse(params.filter) as Record<string, unknown>;
        const ilikeMap: Record<string, string> = {
          poNumber: 'po_number',
          poName: 'po_name',
          customer: 'customer',
        };
        const eqMap: Record<string, string> = {
          companyId: 'company_id',
          departmentId: 'department_id',
        };
        const numEqMap: Record<string, string> = {
          totalMandays: 'total_mandays',
          totalAmount: 'total_amount',
        };

        for (const [key, val] of Object.entries(filters)) {
          if (val === undefined || val === null || val === '') continue;
          if (ilikeMap[key]) {
            query = query.ilike(ilikeMap[key], `%${String(val)}%`);
          } else if (eqMap[key]) {
            query = query.eq(eqMap[key], String(val));
          } else if (numEqMap[key]) {
            query = query.eq(numEqMap[key], Number(val));
          }
        }
      } catch (e) {
        console.error('Error parsing filter params', e);
      }
    }

    if (params?.sort) {
      const isDesc = params.sort.startsWith('-');
      const col = isDesc ? params.sort.slice(1) : params.sort;
      const dbCol = SORT_COLUMN_MAP[col] ?? col;
      query = query.order(dbCol, { ascending: !isDesc });
    } else {
      query = query.order('created_at', { ascending: false });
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
      data: ((data ?? []) as unknown as RawPurchaseOrderRow[]).map(mapPO),
      meta: {
        total,
        page,
        perPage,
        totalPages,
      },
    };
  },

  getPurchaseOrder: async (id: string): Promise<PurchaseOrder> => {
    const { data, error } = await supabase
      .from('purchase_orders')
      .select(PO_SELECT_QUERY)
      .eq('id', id)
      .single();

    if (error) throw error;
    return mapPO(data as unknown as RawPurchaseOrderRow);
  },

  createPurchaseOrder: async (data: {
    poNumber?: string;
    poName: string;
    companyId?: string | null;
    departmentId?: string | null;
    customer?: string;
    totalMandays: number;
    totalAmount: number;
    description?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<PurchaseOrder> => {
    let poNumber = data.poNumber || '';
    if (!poNumber) {
      const { data: latestPO } = await supabase
        .from('purchase_orders')
        .select('po_number')
        .order('po_number', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestPO && /^\d+$/.test(latestPO.po_number)) {
        poNumber = String(Number(latestPO.po_number) + 1);
      } else {
        const countRes = await supabase
          .from('purchase_orders')
          .select('id', { count: 'exact', head: true });
        const count = countRes.count || 0;
        poNumber = String(4200000000 + count + 1);
      }
    }

    const payload = await withAuditCreated({
      po_number: poNumber,
      po_name: data.poName,
      company_id: data.companyId || null,
      department_id: data.departmentId || null,
      customer: data.customer || null,
      total_mandays: data.totalMandays,
      total_amount: data.totalAmount,
      description: data.description,
      start_date: data.startDate || null,
      end_date: data.endDate || null,
      is_active: true,
    });

    const { data: newPo, error } = await supabase
      .from('purchase_orders')
      .insert(payload)
      .select(PO_SELECT_QUERY)
      .single();

    if (error) throw error;
    return mapPO(newPo as unknown as RawPurchaseOrderRow);
  },

  updatePurchaseOrder: async (
    id: string,
    data: Partial<{
      poNumber?: string;
      poName: string;
      companyId?: string | null;
      departmentId?: string | null;
      customer?: string;
      totalMandays: number;
      totalAmount: number;
      description?: string;
      startDate?: string;
      endDate?: string;
    }>
  ): Promise<PurchaseOrder> => {
    const payload = await withAuditUpdated({
      po_number: data.poNumber,
      po_name: data.poName,
      company_id: data.companyId !== undefined ? data.companyId : undefined,
      department_id: data.departmentId !== undefined ? data.departmentId : undefined,
      customer: data.customer,
      total_mandays: data.totalMandays,
      total_amount: data.totalAmount,
      description: data.description,
      start_date: data.startDate || null,
      end_date: data.endDate || null,
    });

    const { data: updatedPo, error } = await supabase
      .from('purchase_orders')
      .update(payload)
      .eq('id', id)
      .select(PO_SELECT_QUERY)
      .single();

    if (error) throw error;
    return mapPO(updatedPo as unknown as RawPurchaseOrderRow);
  },

  deletePurchaseOrder: async (id: string): Promise<void> => {
    const { error } = await supabase.from('purchase_orders').delete().eq('id', id);
    if (error) throw error;
  },

  addProjectToPO: async (
    poId: string,
    data: { projectId: string; allocatedMandays: number; remarks?: string }
  ): Promise<void> => {
    const trimmedRemarks = data.remarks?.trim() || null;
    const payload = await withAuditCreated({
      po_id: poId,
      project_id: data.projectId,
      allocated_mandays: data.allocatedMandays,
      remarks: trimmedRemarks,
    });

    const { error } = await supabase.from('po_projects').insert(payload);
    if (error) throw error;

    if (trimmedRemarks) {
      await supabase
        .from('projects')
        .update({ remarks: trimmedRemarks })
        .eq('id', data.projectId);
    }
  },

  updatePOProjectRemarks: async (poProjectId: string, remarks: string | null): Promise<void> => {
    const trimmedRemarks = remarks?.trim() || null;
    const payload = await withAuditUpdated({
      remarks: trimmedRemarks,
    });

    const { error } = await supabase
      .from('po_projects')
      .update(payload)
      .eq('id', poProjectId);

    if (error) throw error;
  },

  removeProjectFromPO: async (poId: string, projectId: string): Promise<void> => {
    const { error } = await supabase
      .from('po_projects')
      .delete()
      .eq('po_id', poId)
      .eq('project_id', projectId);

    if (error) throw error;
  },

  getPurchaseOrdersByProject: async (projectId: string): Promise<PurchaseOrder[]> => {
    const { data, error } = await supabase
      .from('po_projects')
      .select('purchase_orders(*, po_projects(*, projects(*, application:master_applications!left(name))))')
      .eq('project_id', projectId);

    if (error) throw error;
    return ((data ?? []) as unknown as Array<{ purchase_orders: RawPurchaseOrderRow }>).map((pop) =>
      mapPO(pop.purchase_orders)
    );
  },

  getProjectsWithoutPO: async (): Promise<UnassignedProjectOption[]> => {
    const { data: allProjects, error: err1 } = await supabase
      .from('projects')
      .select('id, name, total_mandays, application:master_applications!left(name)');

    const { data: assignedProjects, error: err2 } = await supabase
      .from('po_projects')
      .select('project_id');

    if (err1) throw err1;
    if (err2) throw err2;

    const assignedIds = new Set((assignedProjects ?? []).map((ap) => ap.project_id));

    return ((allProjects ?? []) as unknown as RawUnassignedProjectRow[])
      .filter((p) => !assignedIds.has(p.id))
      .map((p) => ({
        id: p.id,
        totalMandays: Number(p.total_mandays || 0),
        project: {
          name: p.name || resolveApplicationName(p.application) || 'Unnamed Project',
        },
      }));
  },

  getPOMembers: async (poId: string): Promise<POMemberSummary[]> => {
    const { data, error } = await supabase
      .from('po_members')
      .select('*, project_members(*, members(*)), roles(*)')
      .eq('po_id', poId);

    if (error) throw error;
    return ((data ?? []) as unknown as RawPOMemberRow[]).map((m) => ({
      id: m.id,
      poId: m.po_id,
      projectMemberId: m.project_member_id,
      roleId: m.role_id,
      actualMandays: Number(m.actual_mandays),
      actualHours: Number(m.actual_hours),
      ratePerManday: Number(m.rate_per_manday),
      totalCost: Number(m.total_cost),
      startDate: m.start_date,
      endDate: m.end_date,
      isBillable: m.is_billable,
      role: m.roles
        ? {
            id: m.roles.id,
            code: m.roles.code,
            name: m.roles.name,
          }
        : undefined,
      projectMember: m.project_members
        ? {
            id: m.project_members.id,
            member: m.project_members.members
              ? {
                  id: m.project_members.members.id,
                  fullName: m.project_members.members.full_name,
                  email: m.project_members.members.email,
                }
              : undefined,
          }
        : undefined,
    }));
  },

  assignPOMember: async (data: {
    poId: string;
    projectMemberId: string;
    roleId: string;
    actualMandays?: number;
    actualHours?: number;
  }): Promise<unknown> => {
    const ratePerManday = 0;
    const actualMandays = data.actualMandays || 0;
    const actualHours = data.actualHours || actualMandays * 8;
    const totalCost = actualMandays * ratePerManday;

    const { data: newMember, error } = await supabase
      .from('po_members')
      .insert({
        po_id: data.poId,
        project_member_id: data.projectMemberId,
        role_id: data.roleId,
        actual_mandays: actualMandays,
        actual_hours: actualHours,
        rate_per_manday: ratePerManday,
        total_cost: totalCost,
        is_billable: true,
      })
      .select()
      .single();

    if (error) throw error;
    return newMember;
  },

  updatePOMember: async (id: string, data: { actualMandays: number }): Promise<unknown> => {
    const { data: existing } = await supabase
      .from('po_members')
      .select('*')
      .eq('id', id)
      .single();

    if (!existing) throw new Error('PO Member not found');

    const actualMandays = data.actualMandays;
    const actualHours = actualMandays * 8;
    const totalCost = actualMandays * Number(existing.rate_per_manday);

    const { data: updated, error } = await supabase
      .from('po_members')
      .update({
        actual_mandays: actualMandays,
        actual_hours: actualHours,
        total_cost: totalCost,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return updated;
  },

  removePOMember: async (id: string): Promise<void> => {
    const { error } = await supabase.from('po_members').delete().eq('id', id);
    if (error) throw error;
  },
};
