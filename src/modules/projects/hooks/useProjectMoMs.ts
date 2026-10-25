import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { projectMoMsApi } from '../api/moms.api';
import type { CreateProjectMoMPayload, UpdateProjectMoMPayload } from '../types';

export const useGetProjectMoMs = (projectId: string) => {
  return useQuery({
    queryKey: ['project-moms', projectId],
    queryFn: () => projectMoMsApi.getMoMsByProject(projectId),
    enabled: !!projectId,
  });
};

export const useGetProjectMoM = (id: string) => {
  return useQuery({
    queryKey: ['project-mom', id],
    queryFn: () => projectMoMsApi.getMoMById(id),
    enabled: !!id,
  });
};

export const useCreateProjectMoM = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProjectMoMPayload) => projectMoMsApi.createMoM(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-moms', projectId] });
    },
  });
};

export const useUpdateProjectMoM = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProjectMoMPayload }) =>
      projectMoMsApi.updateMoM(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-moms', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project-mom'] });
    },
  });
};

export const useDeleteProjectMoM = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => projectMoMsApi.deleteMoM(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-moms', projectId] });
    },
  });
};
