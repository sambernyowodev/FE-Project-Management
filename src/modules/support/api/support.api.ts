import { supabase } from '@/shared/api/supabase';
import type {
  SupportTicket,
  CreateSupportTicket,
  UpdateSupportTicket,
  SupportTicketAssignee,
  CreateSupportTicketAssignee,
  UpdateSupportTicketAssignee,
} from '../types';
import { normalizeSupportCategory } from '../utils';
import { withAuditCreated, withAuditUpdated } from '@/shared/utils/audit';

let hasPoIdSupportColumn: boolean | null = null;
async function checkPoIdSupportColumn(): Promise<boolean> {
  if (hasPoIdSupportColumn !== null) return hasPoIdSupportColumn;
  try {
    const { error } = await supabase.from('support_tickets').select('po_id').limit(1);
    hasPoIdSupportColumn = !error;
  } catch {
    hasPoIdSupportColumn = false;
  }
  return hasPoIdSupportColumn;
}

let hasCategorySupportColumns: boolean | null = null;
async function checkCategorySupportColumns(): Promise<boolean> {
  if (hasCategorySupportColumns !== null) return hasCategorySupportColumns;
  try {
    const { error } = await supabase
      .from('support_tickets')
      .select('support_category, reported_at, severity, case_type')
      .limit(1);
    hasCategorySupportColumns = !error;
  } catch {
    hasCategorySupportColumns = false;
  }
  return hasCategorySupportColumns;
}

interface RawAssignee {
  id: string;
  support_ticket_id: string;
  member_id: string;
  role_id: string | null;
  hours_spent: number | string;
  status: string;
  start_date: string | null;
  end_date: string | null;
  notes: string | null;
  user?: {
    id: string;
    email: string;
    full_name: string;
    employee_id?: string | null;
    avatar_url?: string | null;
    is_active: boolean;
  } | null;
  role?: {
    id: string;
    code: string;
    name: string;
  } | null;
}

const mapAssignee = (m: RawAssignee): SupportTicketAssignee =>
  ({
    ...m,
    supportTicketId: m.support_ticket_id,
    memberId: m.member_id,
    roleId: m.role_id,
    hoursSpent: Number(m.hours_spent || 0),
    status: m.status,
    startDate: m.start_date,
    endDate: m.end_date,
    notes: m.notes,
    user: m.user
      ? {
          id: m.user.id,
          email: m.user.email,
          fullName: m.user.full_name,
          employeeId: m.user.employee_id,
          avatarUrl: m.user.avatar_url,
          isActive: m.user.is_active,
        }
      : null,
    role: m.role ?? null,
  }) as unknown as SupportTicketAssignee;

type RawTicketRow = Record<string, unknown> & {
  purchase_orders?: Record<string, unknown> | Record<string, unknown>[] | null;
  purchase_order?: Record<string, unknown> | Record<string, unknown>[] | null;
  application?: Record<string, unknown> | null;
  master_project?: Record<string, unknown> | null;
  company?: Record<string, unknown> | null;
  department?: Record<string, unknown> | null;
  business_owner?: Record<string, unknown> | null;
  assignees?: RawAssignee[] | null;
};

const mapTicket = (t: RawTicketRow): SupportTicket => {
  const po = t.purchase_orders || t.purchase_order;
  const poData = Array.isArray(po) ? po[0] : po;
  const appData = t.application || t.master_project;
  const rawAssignees: RawAssignee[] = Array.isArray(t.assignees) ? t.assignees : [];

  return {
    ...t,
    id: t.id as string,
    ticketCode: t.ticket_code as string,
    applicationId: (t.application_id || t.master_project_id) as string | undefined,
    masterProjectId: (t.application_id || t.master_project_id) as string | undefined,
    picClient: (t.pic_client as string) || '',
    customer: (t.customer as string) || '',
    companyId: (t.company_id as string | null) ?? null,
    departmentId: (t.department_id as string | null) ?? null,
    businessOwnerId: (t.business_owner_id as string | null) ?? null,
    poId: (t.po_id as string | undefined) || (poData?.id as string | undefined),
    poNumber: (poData?.po_number as string | undefined) || undefined,
    purchaseOrder: poData
      ? {
          id: poData.id as string,
          poNumber: poData.po_number as string,
          poName: poData.po_name as string | undefined,
        }
      : null,
    company: t.company
      ? {
          id: t.company.id as string,
          name: t.company.name as string,
          code: t.company.code as string,
        }
      : null,
    department: t.department
      ? { id: t.department.id as string, name: t.department.name as string }
      : null,
    businessOwner: t.business_owner
      ? {
          id: t.business_owner.id as string,
          name: t.business_owner.name as string,
          title: t.business_owner.title as string | null | undefined,
        }
      : null,
    issueTitle: t.issue_title as string,
    issueDescription: t.issue_description as string | null,
    hoursSpent: Number(t.hours_spent || 0),
    mandaysSpent: Number(t.mandays_spent || 0),
    status: t.status as SupportTicket['status'],
    startDate: t.start_date as string | null,
    endDate: t.end_date as string | null,
    folderAttachment: t.folder_attachment as string | null,
    notes: t.notes as string | null,
    updateDate: (t.update_date || t.updated_at) as string | null,
    isActive: Boolean(t.is_active),
    projectName: (appData?.name as string) || '',
    projectId: ((t.application_id || t.master_project_id) as string) || '',
    application: appData ? { id: appData.id as string, name: appData.name as string } : null,
    masterProject: appData
      ? {
          id: appData.id as string,
          name: appData.name as string,
          projectCode: (appData.application_code as string) || '',
        }
      : null,
    assignees: rawAssignees.map(mapAssignee),
    supportCategory: normalizeSupportCategory(t.support_category as string | null | undefined),
    reportedAt: (t.reported_at as string | null) ?? null,
    responseAt: (t.response_at as string | null) ?? null,
    resolvedAt: (t.resolved_at as string | null) ?? null,
    severity: (t.severity as string | null) ?? null,
    activityCategory: (t.activity_category as string | null) ?? null,
    requestType: (t.request_type as string | null) ?? null,
    rootCause: (t.root_cause as string | null) ?? null,
    slaStatus: (t.sla_status as string | null) ?? null,
    featureModule: (t.feature_module as string | null) ?? null,
    caseType: (t.case_type as string | null) ?? null,
    refNumber: (t.ref_number as string | null) ?? null,
    requesterInitial: (t.requester_initial as string | null) ?? null,
    responseMethod: (t.response_method as string | null) ?? null,
    createdBy: (t.created_by as string | null) ?? null,
    updatedBy: (t.updated_by as string | null) ?? null,
    createdAt: t.created_at as string,
    updatedAt: t.updated_at as string,
  } as SupportTicket;
};

function buildSelectQuery(canUsePo: boolean, includeAssignees = false): string {
  const parts = [
    '*',
    'application:master_applications!left(*)',
    'company:companies(*)',
    'department:departments(*)',
    'business_owner:business_owners(*)',
  ];
  if (canUsePo) {
    parts.push('purchase_orders:purchase_orders(*)');
  }
  if (includeAssignees) {
    parts.push('assignees:support_ticket_assignees(id, support_ticket_id, member_id, role_id, hours_spent, status, start_date, end_date, notes, user:members(id, email, full_name, employee_id, avatar_url, is_active), role:roles(id, code, name))');
  }
  return parts.join(', ');
}

interface DateRangeFilterValue {
  from?: string;
  to?: string;
}

type FilterableTicketQuery<TQuery> = {
  or: (filters: string) => TQuery;
  eq: (column: string, value: unknown) => TQuery;
  gte: (column: string, value: unknown) => TQuery;
  lte: (column: string, value: unknown) => TQuery;
  is: (column: string, value: null) => TQuery;
  not: (column: string, operator: string, value: null) => TQuery;
  ilike: (column: string, pattern: string) => TQuery;
};

function applyStartDateFilter<TQuery extends FilterableTicketQuery<TQuery>>(
  query: TQuery,
  val: unknown
): TQuery {
  if (typeof val === 'string') {
    return query.eq('start_date', val);
  }
  if (typeof val === 'object' && val !== null) {
    const range = val as DateRangeFilterValue;
    let nextQuery = query;
    if (range.from) nextQuery = nextQuery.gte('start_date', range.from);
    if (range.to) nextQuery = nextQuery.lte('start_date', range.to);
    return nextQuery;
  }
  return query;
}

function applyPoFilter<TQuery extends FilterableTicketQuery<TQuery>>(
  query: TQuery,
  val: unknown
): TQuery {
  if (val === 'null') return query.is('po_id', null);
  if (val === 'not_null') return query.not('po_id', 'is', null);
  return query.eq('po_id', val);
}

const DIRECT_EQ_FILTER_MAP: Record<string, string> = {
  status: 'status',
  companyId: 'company_id',
  departmentId: 'department_id',
  businessOwnerId: 'business_owner_id',
};

function applySingleTicketFilter<TQuery extends FilterableTicketQuery<TQuery>>(
  query: TQuery,
  key: string,
  val: unknown,
  options: { canUsePo: boolean; canUseCategoryCols: boolean }
): TQuery {
  const directCol = DIRECT_EQ_FILTER_MAP[key];
  if (directCol) return query.eq(directCol, val);

  if (key === 'poId' && options.canUsePo) {
    return applyPoFilter(query, val);
  }
  if (key === 'supportCategory' && options.canUseCategoryCols) {
    return query.eq('support_category', val);
  }
  if (key === 'severity' && options.canUseCategoryCols) {
    return query.eq('severity', val);
  }
  if (key === 'applicationId' || key === 'masterProjectId') {
    return val === 'null' ? query.is('application_id', null) : query.eq('application_id', val);
  }
  if (key === 'ticketCode') {
    return query.ilike('ticket_code', `%${String(val)}%`);
  }
  if (key === 'projectName') {
    return query.ilike('application.name', `%${String(val)}%`);
  }
  if (key === 'startDate') {
    return applyStartDateFilter(query, val);
  }
  if (key === 'hoursSpent') {
    const parsedHours = Number(val);
    return Number.isNaN(parsedHours) ? query : query.eq('hours_spent', parsedHours);
  }
  return query;
}

function applyTicketFilters<TQuery extends FilterableTicketQuery<TQuery>>(
  initialQuery: TQuery,
  params: { search?: string; filter?: string } | undefined,
  options: { canUsePo: boolean; canUseCategoryCols: boolean }
): TQuery {
  let query = initialQuery;

  if (params?.search) {
    const term = params.search.trim();
    if (term) {
      query = query.or(`issue_title.ilike.%${term}%,ticket_code.ilike.%${term}%,issue_description.ilike.%${term}%`);
    }
  }

  if (!params?.filter) return query;

  try {
    const filters = JSON.parse(params.filter) as Record<string, unknown>;
    for (const [key, val] of Object.entries(filters)) {
      if (val === undefined || val === null || val === '') continue;
      query = applySingleTicketFilter(query, key, val, options);
    }
  } catch (e) {
    console.error('Error parsing filter params', e);
  }

  return query;
}

const SORT_COLUMN_MAP: Record<string, string> = {
  ticketCode: 'ticket_code',
  hoursSpent: 'hours_spent',
  mandaysSpent: 'mandays_spent',
  startDate: 'start_date',
  endDate: 'end_date',
  supportCategory: 'support_category',
  severity: 'severity',
};

function applyTicketSort<TQuery extends {
  order: (column: string, options: { ascending: boolean }) => TQuery;
}>(query: TQuery, sort?: string): TQuery {
  if (!sort) {
    return query.order('created_at', { ascending: false });
  }
  const isDesc = sort.startsWith('-');
  const column = isDesc ? sort.substring(1) : sort;
  const dbColumn = SORT_COLUMN_MAP[column] || column;
  return query.order(dbColumn, { ascending: !isDesc });
}

function attachCategoryFields(
  payload: Record<string, unknown>,
  data: Partial<CreateSupportTicket & UpdateSupportTicket>,
  canUseCategoryCols: boolean
) {
  if (!canUseCategoryCols) return;
  if (data.supportCategory !== undefined) payload.support_category = data.supportCategory;
  if (data.reportedAt !== undefined) payload.reported_at = data.reportedAt;
  if (data.responseAt !== undefined) payload.response_at = data.responseAt;
  if (data.resolvedAt !== undefined) payload.resolved_at = data.resolvedAt;
  if (data.severity !== undefined) payload.severity = data.severity;
  if (data.activityCategory !== undefined) payload.activity_category = data.activityCategory;
  if (data.requestType !== undefined) payload.request_type = data.requestType;
  if (data.rootCause !== undefined) payload.root_cause = data.rootCause;
  if (data.slaStatus !== undefined) payload.sla_status = data.slaStatus;
  if (data.featureModule !== undefined) payload.feature_module = data.featureModule;
  if (data.caseType !== undefined) payload.case_type = data.caseType;
  if (data.refNumber !== undefined) payload.ref_number = data.refNumber;
  if (data.requesterInitial !== undefined) payload.requester_initial = data.requesterInitial;
  if (data.responseMethod !== undefined) payload.response_method = data.responseMethod;
}

async function resolveOrCreateMasterApp(
  applicationIdInput: string | null | undefined,
  masterProjectName?: string
): Promise<string | null | undefined> {
  if (applicationIdInput) return applicationIdInput;
  if (!masterProjectName) return applicationIdInput;

  const { data: existingMaster } = await supabase
    .from('master_applications')
    .select('id')
    .eq('name', masterProjectName)
    .maybeSingle();

  if (existingMaster) {
    return existingMaster.id;
  }

  const masterPayload = await withAuditCreated({
    name: masterProjectName,
    description: `Created automatically during support ticket creation for ${masterProjectName}`,
    platform: 'OS',
    is_active: true,
  });

  const { data: newMaster, error: mErr } = await supabase
    .from('master_applications')
    .insert(masterPayload)
    .select('id')
    .single();
  if (mErr) throw mErr;
  return newMaster.id;
}

async function generateUniqueTicketCode(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `SUP-${year}-`;

  const { data: tickets } = await supabase
    .from('support_tickets')
    .select('ticket_code')
    .like('ticket_code', `${prefix}%`)
    .order('ticket_code', { ascending: false })
    .limit(100);

  let nextNum: number;
  if (tickets && tickets.length > 0) {
    const numbers = tickets.map((t) => {
      const parts = (t.ticket_code || '').split('-');
      if (parts.length >= 3) {
        const num = Number.parseInt(parts[2], 10);
        return Number.isNaN(num) ? 0 : num;
      }
      return 0;
    });
    nextNum = Math.max(...numbers, 0) + 1;
  } else {
    const { count } = await supabase.from('support_tickets').select('id', { count: 'exact', head: true });
    nextNum = (count || 0) + 1;
  }

  let ticketCode = `${prefix}${String(nextNum).padStart(4, '0')}`;
  let attempts = 0;

  while (attempts < 25) {
    attempts++;
    const { data: existing } = await supabase
      .from('support_tickets')
      .select('id')
      .eq('ticket_code', ticketCode)
      .maybeSingle();

    if (!existing) return ticketCode;
    nextNum++;
    ticketCode = `${prefix}${String(nextNum).padStart(4, '0')}`;
  }

  return ticketCode;
}

export const supportApi = {
  getTickets: async (params?: {
    page?: number;
    perPage?: number;
    sort?: string;
    search?: string;
    filter?: string;
  }): Promise<{
    data: SupportTicket[];
    meta?: { total: number; page: number; perPage: number; totalPages: number };
  }> => {
    const [canUsePo, canUseCategoryCols] = await Promise.all([
      checkPoIdSupportColumn(),
      checkCategorySupportColumns(),
    ]);

    const selectQuery = buildSelectQuery(canUsePo, false);
    let query = supabase.from('support_tickets').select(selectQuery, { count: 'exact' });
    query = applyTicketFilters(query, params, { canUsePo, canUseCategoryCols });
    query = applyTicketSort(query, params?.sort);

    const page = params?.page || 1;
    const perPage = params?.perPage || 10;
    const from = (page - 1) * perPage;
    const to = from + perPage - 1;

    const { data, count, error } = await query.range(from, to);
    if (error) throw error;

    return {
      data: (data || []).map((row) => mapTicket(row as unknown as RawTicketRow)),
      meta: {
        total: count || 0,
        page,
        perPage,
        totalPages: Math.ceil((count || 0) / perPage),
      },
    };
  },

  getTicketsForExport: async (params?: {
    sort?: string;
    search?: string;
    filter?: string;
    category?: string;
  }): Promise<SupportTicket[]> => {
    const [canUsePo, canUseCategoryCols] = await Promise.all([
      checkPoIdSupportColumn(),
      checkCategorySupportColumns(),
    ]);

    const selectQuery = buildSelectQuery(canUsePo, true);
    let query = supabase.from('support_tickets').select(selectQuery);
    query = applyTicketFilters(query, params, { canUsePo, canUseCategoryCols });

    if (params?.category && params.category !== 'ALL' && canUseCategoryCols) {
      query = query.eq('support_category', params.category);
    }

    query = applyTicketSort(query, params?.sort);
    const { data, error } = await query.range(0, 4999);
    if (error) throw error;

    return (data || []).map((row) => mapTicket(row as unknown as RawTicketRow));
  },

  getTicketById: async (id: string): Promise<SupportTicket> => {
    const canUsePo = await checkPoIdSupportColumn();
    const selectQuery = buildSelectQuery(canUsePo, false);

    const { data, error } = await supabase
      .from('support_tickets')
      .select(selectQuery)
      .eq('id', id)
      .single();
    if (error) throw error;
    return mapTicket(data as unknown as RawTicketRow);
  },

  createTicket: async (
    data: CreateSupportTicket & { companyId?: string | null; departmentId?: string | null; businessOwnerId?: string | null }
  ): Promise<SupportTicket> => {
    const resolvedAppId = await resolveOrCreateMasterApp(
      data.applicationId ?? data.masterProjectId ?? null,
      data.masterProjectName
    );

    const ticketCode = data.ticketCode?.trim() ? data.ticketCode.trim() : await generateUniqueTicketCode();

    const [canUsePo, canUseCategoryCols] = await Promise.all([
      checkPoIdSupportColumn(),
      checkCategorySupportColumns(),
    ]);

    const rawInsertPayload: Record<string, unknown> = {
      ticket_code: ticketCode,
      application_id: resolvedAppId ?? null,
      customer: data.customer ?? null,
      pic_client: data.picClient ?? null,
      issue_title: data.issueTitle,
      issue_description: data.issueDescription ?? null,
      hours_spent: 0,
      mandays_spent: 0,
      status: data.status || 'OPEN',
      notes: data.notes ?? null,
      is_active: true,
      start_date: data.startDate ?? null,
      end_date: data.endDate ?? null,
      folder_attachment: data.folderAttachment ?? null,
    };

    if (data.companyId !== undefined) rawInsertPayload.company_id = data.companyId || null;
    if (data.departmentId !== undefined) rawInsertPayload.department_id = data.departmentId || null;
    if (data.businessOwnerId !== undefined) rawInsertPayload.business_owner_id = data.businessOwnerId || null;
    if (canUsePo && data.poId !== undefined) rawInsertPayload.po_id = data.poId || null;

    attachCategoryFields(rawInsertPayload, data, canUseCategoryCols);

    const insertPayload = await withAuditCreated(rawInsertPayload);
    const selectQuery = buildSelectQuery(canUsePo, false);

    const { data: ticket, error } = await supabase
      .from('support_tickets')
      .insert(insertPayload)
      .select(selectQuery)
      .single();
    if (error) throw error;
    return mapTicket(ticket as unknown as RawTicketRow);
  },

  updateTicket: async (
    id: string,
    data: UpdateSupportTicket & { companyId?: string | null; departmentId?: string | null; businessOwnerId?: string | null }
  ): Promise<SupportTicket> => {
    const appIdInput =
      data.applicationId !== undefined
        ? data.applicationId || null
        : data.masterProjectId !== undefined
          ? data.masterProjectId || null
          : undefined;
    const resolvedAppId = await resolveOrCreateMasterApp(appIdInput, data.masterProjectName);

    const [canUsePo, canUseCategoryCols] = await Promise.all([
      checkPoIdSupportColumn(),
      checkCategorySupportColumns(),
    ]);

    const rawUpdatePayload: Record<string, unknown> = {
      application_id: resolvedAppId,
      customer: data.customer,
      pic_client: data.picClient,
      issue_title: data.issueTitle,
      issue_description: data.issueDescription,
      status: data.status,
      notes: data.notes,
      start_date: data.startDate,
      end_date: data.endDate,
      folder_attachment: data.folderAttachment,
    };

    if (data.companyId !== undefined) rawUpdatePayload.company_id = data.companyId || null;
    if (data.departmentId !== undefined) rawUpdatePayload.department_id = data.departmentId || null;
    if (data.businessOwnerId !== undefined) rawUpdatePayload.business_owner_id = data.businessOwnerId || null;
    if (canUsePo && data.poId !== undefined) rawUpdatePayload.po_id = data.poId || null;

    attachCategoryFields(rawUpdatePayload, data, canUseCategoryCols);

    const updatePayload = await withAuditUpdated(rawUpdatePayload);
    const selectQuery = buildSelectQuery(canUsePo, false);

    const { data: ticket, error } = await supabase
      .from('support_tickets')
      .update(updatePayload)
      .eq('id', id)
      .select(selectQuery)
      .single();
    if (error) throw error;
    return mapTicket(ticket as unknown as RawTicketRow);
  },

  bulkUpdateTickets: async (
    ids: string[],
    data: { poId?: string | null; status?: string }
  ): Promise<number> => {
    if (ids.length === 0) return 0;

    const canUsePo = await checkPoIdSupportColumn();
    const rawPatch: Record<string, unknown> = {};
    if (canUsePo && data.poId !== undefined) {
      rawPatch.po_id = data.poId || null;
    }
    if (data.status !== undefined) {
      rawPatch.status = data.status;
    }
    if (Object.keys(rawPatch).length === 0) return 0;

    const patch = await withAuditUpdated(rawPatch);
    const chunkSize = 200;
    let updatedTotal = 0;

    for (let i = 0; i < ids.length; i += chunkSize) {
      const chunk = ids.slice(i, i + chunkSize);
      const { error } = await supabase
        .from('support_tickets')
        .update(patch)
        .in('id', chunk);
      if (error) throw error;
      updatedTotal += chunk.length;
    }

    return updatedTotal;
  },

  deleteTicket: async (id: string): Promise<void> => {
    const { error } = await supabase.from('support_tickets').delete().eq('id', id);
    if (error) throw error;
  },

  getTicketAssignees: async (ticketId: string): Promise<SupportTicketAssignee[]> => {
    const { data, error } = await supabase
      .from('support_ticket_assignees')
      .select('*, user:members(*), role:roles(*)')
      .eq('support_ticket_id', ticketId);
    if (error) throw error;
    return (data || []).map((m) => mapAssignee(m as unknown as RawAssignee));
  },

  addTicketAssignee: async (
    ticketId: string,
    data: CreateSupportTicketAssignee
  ): Promise<SupportTicketAssignee> => {
    const payload = await withAuditCreated({
      support_ticket_id: ticketId,
      member_id: data.userId as string,
      role_id: data.roleId as string | null,
      hours_spent: data.hoursSpent || 0,
      status: data.status || 'OPEN',
      start_date: data.startDate,
      end_date: data.endDate,
      notes: data.notes,
    });

    const { data: member, error } = await supabase
      .from('support_ticket_assignees')
      .insert(payload)
      .select('*, user:members(*), role:roles(*)')
      .single();
    if (error) throw error;

    return mapAssignee(member as unknown as RawAssignee);
  },

  updateTicketAssignee: async (
    ticketId: string,
    assigneeId: string,
    data: UpdateSupportTicketAssignee
  ): Promise<SupportTicketAssignee> => {
    const payload = await withAuditUpdated({
      role_id: data.roleId as string | null,
      hours_spent: data.hoursSpent,
      status: data.status,
      start_date: data.startDate,
      end_date: data.endDate,
      notes: data.notes,
    });

    const { data: member, error } = await supabase
      .from('support_ticket_assignees')
      .update(payload)
      .eq('support_ticket_id', ticketId)
      .eq('id', assigneeId)
      .select('*, user:members(*), role:roles(*)')
      .single();
    if (error) throw error;

    return mapAssignee(member as unknown as RawAssignee);
  },

  removeTicketAssignee: async (ticketId: string, assigneeId: string): Promise<void> => {
    const { error } = await supabase
      .from('support_ticket_assignees')
      .delete()
      .eq('support_ticket_id', ticketId)
      .eq('id', assigneeId);
    if (error) throw error;
  },
};
