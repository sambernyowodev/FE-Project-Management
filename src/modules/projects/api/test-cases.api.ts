import { supabase } from '@/shared/api/supabase';
import type { ProjectTestCase, CreateProjectTestCasePayload, UpdateProjectTestCasePayload } from '../types';

interface ProjectTestCaseRow {
  id: string;
  project_id: string;
  sprint_name?: string | null;
  crq_number?: string | null;
  scenario_id: string;
  test_case_id: string;
  key_feature: string;
  scenario: string;
  test_type?: 'Positive' | 'Negative' | null;
  role?: string | null;
  precondition?: string | null;
  step: string;
  expected_result: string;
  actual_result?: string | null;
  status?: 'Untested' | 'Passed' | 'Failed' | 'Blocker' | null;
  plan_execution_time?: string | null;
  actual_execution_time?: string | null;
  sort_order?: number;
  created_at: string;
  updated_at: string;
}

const mapTestCase = (row: ProjectTestCaseRow): ProjectTestCase => ({
  id: row.id,
  projectId: row.project_id,
  sprintName: row.sprint_name || undefined,
  crqNumber: row.crq_number || undefined,
  scenarioId: row.scenario_id,
  testCaseId: row.test_case_id,
  keyFeature: row.key_feature,
  scenario: row.scenario,
  testType: row.test_type || 'Positive',
  role: row.role || undefined,
  precondition: row.precondition || undefined,
  step: row.step,
  expectedResult: row.expected_result,
  actualResult: row.actual_result || undefined,
  status: row.status || 'Untested',
  planExecutionTime: row.plan_execution_time || undefined,
  actualExecutionTime: row.actual_execution_time || undefined,
  sortOrder: row.sort_order ?? 0,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const projectTestCasesApi = {
  getTestCasesByProject: async (projectId: string): Promise<ProjectTestCase[]> => {
    const { data, error } = await supabase
      .from('project_test_cases')
      .select('*')
      .eq('project_id', projectId)
      .order('sort_order', { ascending: true })
      .order('scenario_id', { ascending: true })
      .order('test_case_id', { ascending: true });

    if (error) throw error;
    return ((data || []) as unknown as ProjectTestCaseRow[]).map(mapTestCase);
  },

  createTestCase: async (payload: CreateProjectTestCasePayload): Promise<ProjectTestCase> => {
    const rawPayload: Record<string, unknown> = {
      project_id: payload.projectId,
      sprint_name: payload.sprintName || null,
      crq_number: payload.crqNumber || null,
      scenario_id: payload.scenarioId,
      test_case_id: payload.testCaseId,
      key_feature: payload.keyFeature,
      scenario: payload.scenario,
      test_type: payload.testType || 'Positive',
      role: payload.role || null,
      precondition: payload.precondition || null,
      step: payload.step,
      expected_result: payload.expectedResult,
      actual_result: payload.actualResult || null,
      status: payload.status || 'Untested',
      plan_execution_time: payload.planExecutionTime || null,
      actual_execution_time: payload.actualExecutionTime || null,
      sort_order: payload.sortOrder ?? 0,
    };

    const { data, error } = await supabase
      .from('project_test_cases')
      .insert(rawPayload)
      .select()
      .single();

    if (error) throw error;
    return mapTestCase(data as unknown as ProjectTestCaseRow);
  },

  bulkSaveTestCases: async (
    projectId: string,
    cases: CreateProjectTestCasePayload[],
    replaceExisting = false
  ): Promise<ProjectTestCase[]> => {
    if (replaceExisting) {
      const { error: delError } = await supabase
        .from('project_test_cases')
        .delete()
        .eq('project_id', projectId);
      if (delError) {
        console.error('Error replacing existing test cases:', delError);
        throw delError;
      }
    }

    const sanitizeDate = (val?: string | null): string | null => {
      if (!val || typeof val !== 'string') return null;
      const trimmed = val.trim();
      if (!trimmed) return null;
      if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
        return trimmed.slice(0, 10);
      }
      return null;
    };

    const rawRows = cases.map((c, idx) => ({
      project_id: projectId,
      sprint_name: c.sprintName || null,
      crq_number: c.crqNumber || null,
      scenario_id: c.scenarioId,
      test_case_id: c.testCaseId,
      key_feature: c.keyFeature,
      scenario: c.scenario,
      test_type: c.testType || 'Positive',
      role: c.role || null,
      precondition: c.precondition || null,
      step: c.step,
      expected_result: c.expectedResult,
      actual_result: c.actualResult || null,
      status: c.status || 'Untested',
      plan_execution_time: sanitizeDate(c.planExecutionTime),
      actual_execution_time: sanitizeDate(c.actualExecutionTime),
      sort_order: c.sortOrder ?? idx,
    }));

    // Insert in batches of 20 to avoid HTTP request payload limits
    const batchSize = 20;
    const insertedIds: string[] = [];
    for (let i = 0; i < rawRows.length; i += batchSize) {
      const batch = rawRows.slice(i, i + batchSize);
      const { data, error } = await supabase
        .from('project_test_cases')
        .insert(batch)
        .select('id');

      if (error) {
        console.error('Error inserting test case batch:', error);
        throw error;
      }
      if (data) {
        insertedIds.push(...data.map(d => d.id));
      }
    }

    return insertedIds.map(id => ({ id } as unknown as ProjectTestCase));
  },

  updateTestCase: async (id: string, payload: UpdateProjectTestCasePayload): Promise<ProjectTestCase> => {
    const rawPayload: Record<string, unknown> = {};
    if (payload.sprintName !== undefined) rawPayload.sprint_name = payload.sprintName;
    if (payload.crqNumber !== undefined) rawPayload.crq_number = payload.crqNumber;
    if (payload.scenarioId !== undefined) rawPayload.scenario_id = payload.scenarioId;
    if (payload.testCaseId !== undefined) rawPayload.test_case_id = payload.testCaseId;
    if (payload.keyFeature !== undefined) rawPayload.key_feature = payload.keyFeature;
    if (payload.scenario !== undefined) rawPayload.scenario = payload.scenario;
    if (payload.testType !== undefined) rawPayload.test_type = payload.testType;
    if (payload.role !== undefined) rawPayload.role = payload.role;
    if (payload.precondition !== undefined) rawPayload.precondition = payload.precondition;
    if (payload.step !== undefined) rawPayload.step = payload.step;
    if (payload.expectedResult !== undefined) rawPayload.expected_result = payload.expectedResult;
    if (payload.actualResult !== undefined) rawPayload.actual_result = payload.actualResult;
    if (payload.status !== undefined) rawPayload.status = payload.status;
    if (payload.planExecutionTime !== undefined) rawPayload.plan_execution_time = payload.planExecutionTime;
    if (payload.actualExecutionTime !== undefined) rawPayload.actual_execution_time = payload.actualExecutionTime;
    if (payload.sortOrder !== undefined) rawPayload.sort_order = payload.sortOrder;

    const { data, error } = await supabase
      .from('project_test_cases')
      .update(rawPayload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return mapTestCase(data as unknown as ProjectTestCaseRow);
  },

  deleteTestCase: async (id: string): Promise<void> => {
    const { error } = await supabase
      .from('project_test_cases')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },

  deleteAllByProject: async (projectId: string): Promise<void> => {
    const { error } = await supabase
      .from('project_test_cases')
      .delete()
      .eq('project_id', projectId);

    if (error) throw error;
  },

  updateProjectSprintAndCrq: async (
    projectId: string,
    sprintName: string | null,
    crqNumber: string | null
  ): Promise<void> => {
    const { error } = await supabase
      .from('project_test_cases')
      .update({
        sprint_name: sprintName,
        crq_number: crqNumber,
      })
      .eq('project_id', projectId);

    if (error) throw error;
  },
};
