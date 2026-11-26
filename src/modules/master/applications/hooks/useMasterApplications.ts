import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { masterApplicationsApi } from '../api/applications.api';

export const useGetMasterApplications = (params?: {
  page?: number;
  perPage?: number;
  sort?: string;
  search?: string;
  filter?: string;
}) => {
  return useQuery({
    queryKey: ['master-applications', params],
    queryFn: () => masterApplicationsApi.getMasterApplications(params),
  });
};

export const useGetMasterApplication = (id: string) => {
  return useQuery({
    queryKey: ['master-applications', id],
    queryFn: () => masterApplicationsApi.getMasterApplicationById(id),
    enabled: !!id,
  });
};

export const useCreateMasterApplication = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: masterApplicationsApi.createMasterApplication,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master-applications'] });
      queryClient.invalidateQueries({ queryKey: ['master-projects'] });
    },
  });
};

export const useUpdateMasterApplication = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      masterApplicationsApi.updateMasterApplication(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['master-applications'] });
      queryClient.invalidateQueries({ queryKey: ['master-applications', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['master-projects'] });
    },
  });
};

export const useDeleteMasterApplication = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: masterApplicationsApi.deleteMasterApplication,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master-applications'] });
      queryClient.invalidateQueries({ queryKey: ['master-projects'] });
    },
  });
};

// Aliases for backward compatibility
export const useGetMasterProjects = useGetMasterApplications;
export const useGetMasterProject = useGetMasterApplication;
export const useCreateMasterProject = useCreateMasterApplication;
export const useUpdateMasterProject = useUpdateMasterApplication;
export const useDeleteMasterProject = useDeleteMasterApplication;
