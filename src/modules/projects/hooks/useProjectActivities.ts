import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { projectActivitiesApi } from '../api/project-activities.api';
import type { CreateProjectActivity, UpdateProjectActivity } from '../types';

export const useGetProjectActivities = (projectId: string) => {
  return useQuery({
    queryKey: ['project-activities', projectId],
    queryFn: () => projectActivitiesApi.getActivitiesByProject(projectId),
    enabled: !!projectId,
  });
};

export const useCreateProjectActivity = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProjectActivity) => projectActivitiesApi.createActivity(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-activities', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project-members', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
};

export const useUpdateProjectActivity = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProjectActivity }) =>
      projectActivitiesApi.updateActivity(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-activities', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project-members', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
};

export const useDeleteProjectActivity = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => projectActivitiesApi.deleteActivity(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-activities', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project-members', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
};

export const useUpdateActivityProgress = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, progressPct }: { id: string; progressPct: number }) =>
      projectActivitiesApi.updateActivityProgress(id, progressPct),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-activities', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project-members', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
};

export const useBulkImportActivities = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      mode,
      newActivities,
      updateActivities
    }: {
      mode: 'append' | 'replace' | 'upsert';
      newActivities: (CreateProjectActivity & { parentName?: string })[];
      updateActivities?: { id: string; data: UpdateProjectActivity & { parentName?: string } }[];
    }) => {
      // Map to hold activityName.toLowerCase() -> id
      const nameToIdMap = new Map<string, string>();

      // Load existing activities to resolve parent names
      if (mode !== 'replace') {
        const existing = await projectActivitiesApi.getActivitiesByProject(projectId);
        existing.forEach(a => {
          nameToIdMap.set(a.activityName.trim().toLowerCase(), a.id);
        });
      }

      if (mode === 'replace') {
        await projectActivitiesApi.deleteAllProjectActivities(projectId);
      }

      // Step A: Handle updates
      if (mode === 'upsert' && updateActivities && updateActivities.length > 0) {
        // Separate updates into root and children
        const rootUpdates = updateActivities.filter(item => !item.data.parentName);
        const childUpdates = updateActivities.filter(item => Boolean(item.data.parentName));

        for (const item of rootUpdates) {
          await projectActivitiesApi.updateActivity(item.id, {
            ...item.data,
            parentId: null
          });
          if (item.data.activityName) {
            nameToIdMap.set(item.data.activityName.trim().toLowerCase(), item.id);
          }
        }

        for (const item of childUpdates) {
          const pName = item.data.parentName?.trim().toLowerCase();
          const parentId = pName ? nameToIdMap.get(pName) || null : null;
          await projectActivitiesApi.updateActivity(item.id, {
            ...item.data,
            parentId
          });
          if (item.data.activityName) {
            nameToIdMap.set(item.data.activityName.trim().toLowerCase(), item.id);
          }
        }
      }

      // Step B: Handle new activities creation
      if (newActivities.length > 0) {
        // 1. Separate into root tasks (no parentName) and subtasks (has parentName)
        const rootNews = newActivities.filter(item => !item.parentName);
        const childNews = newActivities.filter(item => Boolean(item.parentName));

        // 2. Insert root activities first
        if (rootNews.length > 0) {
          const createdRoots = await projectActivitiesApi.bulkCreateActivities(
            rootNews.map(item => ({ ...item, parentId: null }))
          );
          createdRoots.forEach(r => {
            nameToIdMap.set(r.activityName.trim().toLowerCase(), r.id);
          });
        }

        // 3. Resolve parentId for subtasks and insert them
        if (childNews.length > 0) {
          const resolvedChildPayloads = childNews.map(item => {
            const pName = item.parentName?.trim().toLowerCase();
            const parentId = pName ? nameToIdMap.get(pName) || null : null;
            return {
              ...item,
              parentId
            };
          });

          await projectActivitiesApi.bulkCreateActivities(resolvedChildPayloads);
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-activities', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project-members', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
};
