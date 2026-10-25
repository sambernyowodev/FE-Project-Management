import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { projectTestCasesApi } from '../api/test-cases.api';
import type { CreateProjectTestCasePayload, UpdateProjectTestCasePayload } from '../types';

export const useGetProjectTestCases = (projectId: string) => {
  return useQuery({
    queryKey: ['project-test-cases', projectId],
    queryFn: () => projectTestCasesApi.getTestCasesByProject(projectId),
    enabled: !!projectId,
  });
};

export const useCreateProjectTestCase = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProjectTestCasePayload) => projectTestCasesApi.createTestCase(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-test-cases', projectId] });
    },
  });
};

export const useBulkSaveProjectTestCases = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      cases,
      replaceExisting = false,
    }: {
      cases: CreateProjectTestCasePayload[];
      replaceExisting?: boolean;
    }) => projectTestCasesApi.bulkSaveTestCases(projectId, cases, replaceExisting),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-test-cases', projectId] });
    },
  });
};

export const useUpdateProjectTestCase = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProjectTestCasePayload }) =>
      projectTestCasesApi.updateTestCase(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-test-cases', projectId] });
    },
  });
};

export const useDeleteProjectTestCase = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => projectTestCasesApi.deleteTestCase(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-test-cases', projectId] });
    },
  });
};

export const useDeleteAllProjectTestCases = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => projectTestCasesApi.deleteAllByProject(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-test-cases', projectId] });
    },
  });
};

export const useUpdateProjectSprintAndCrq = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sprintName, crqNumber }: { sprintName: string | null; crqNumber: string | null }) =>
      projectTestCasesApi.updateProjectSprintAndCrq(projectId, sprintName, crqNumber),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-test-cases', projectId] });
    },
  });
};
