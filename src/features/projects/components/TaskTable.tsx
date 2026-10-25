import { useState } from 'react';
import { Plus, Edit, Trash2, CornerDownRight, Check, X, Calendar, User, Milestone } from 'lucide-react';
import { useDeleteProjectActivity, useUpdateActivityProgress } from '@/modules/projects/hooks/useProjectActivities';
import { StatusBadge } from '@/shared/components/common/StatusBadge';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { formatDate } from '@/shared/lib/formatter';
import { getScheduleVariance } from '@/shared/lib/project-calculations';
import type { ProjectActivity, ProjectMember } from '@/modules/projects/types';

interface TaskTableProps {
  projectId: string;
  activities: ProjectActivity[];
  members: ProjectMember[];
  onEditActivity: (activity: ProjectActivity) => void;
  onAddSubActivity: (parentId: string) => void;
}

export function TaskTable({ 
  projectId, 
  activities = [], 
  members = [], 
  onEditActivity, 
  onAddSubActivity 
}: TaskTableProps) {
  const deleteMutation = useDeleteProjectActivity(projectId);
  const progressMutation = useUpdateActivityProgress(projectId);

  // Keep track of which activity progress is being edited inline
  const [editingProgressId, setEditingProgressId] = useState<string | null>(null);
  const [tempProgress, setTempProgress] = useState<string>('0');
  const [deletingActivity, setDeletingActivity] = useState<{ id: string; name: string } | null>(null);

  // Flatten and sort activities so children appear directly under their parents
  const rootActivities = activities
    .filter(a => !a.parentId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
    
  const sortedActivities: ProjectActivity[] = [];
  rootActivities.forEach(parent => {
    sortedActivities.push(parent);
    const children = activities
      .filter(a => a.parentId === parent.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    sortedActivities.push(...children);
  });

  const handleConfirmDelete = () => {
    if (!deletingActivity) return;
    deleteMutation.mutate(deletingActivity.id, {
      onSettled: () => setDeletingActivity(null),
    });
  };

  const startInlineEdit = (activity: ProjectActivity) => {
    const hasChildren = activities.some(a => a.parentId === activity.id);
    if (hasChildren) return;
    setEditingProgressId(activity.id);
    setTempProgress(String(activity.progressPct || 0));
  };

  const saveInlineProgress = (id: string) => {
    const val = Math.min(100, Math.max(0, Number(tempProgress) || 0));
    progressMutation.mutate(
      { id, progressPct: val },
      {
        onSuccess: () => {
          setEditingProgressId(null);
        }
      }
    );
  };

  const getMemberName = (userId?: string) => {
    if (!userId) return '-';
    const member = members.find(m => m.memberId === userId || m.user?.id === userId);
    return member?.user?.fullName || `ID: ${userId}`;
  };


  return (
    <div className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm overflow-hidden flex flex-col h-[600px]">
      <div className="px-6 py-4 border-b border-outline-variant bg-surface-container-low flex justify-between items-center shrink-0">
        <h3 className="font-bold text-on-background">Daftar Aktivitas & Tahapan</h3>
        <span className="text-xs text-secondary font-medium">{activities.length} Aktivitas Terinput</span>
      </div>

      <div className="overflow-auto flex-1 relative">
        <table className="w-full text-left border-collapse min-w-[980px]">
          <thead className="sticky top-0 z-10 shadow-xs">
            <tr className="border-b border-outline-variant bg-surface-container-low">
              <th className="px-6 py-3 text-xs font-bold text-secondary uppercase tracking-wider w-[24%] bg-surface-container-low">Aktivitas / Task</th>
              <th className="px-4 py-3 text-xs font-bold text-secondary uppercase tracking-wider bg-surface-container-low">Phase</th>
              <th className="px-4 py-3 text-xs font-bold text-secondary uppercase tracking-wider w-[7%] text-center bg-surface-container-low">Mandays</th>
              <th className="px-4 py-3 text-xs font-bold text-secondary uppercase tracking-wider w-[210px] min-w-[210px] max-w-[210px] bg-surface-container-low">Jadwal Rencana</th>
              <th className="px-4 py-3 text-xs font-bold text-secondary uppercase tracking-wider w-[210px] min-w-[210px] max-w-[210px] bg-surface-container-low">Jadwal Actual</th>
              <th className="px-4 py-3 text-xs font-bold text-secondary uppercase tracking-wider bg-surface-container-low">Resource</th>
              <th className="px-4 py-3 text-xs font-bold text-secondary uppercase tracking-wider w-[13%] bg-surface-container-low">Progress</th>
              <th className="px-6 py-3 text-xs font-bold text-secondary uppercase tracking-wider text-right w-[10%] bg-surface-container-low">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {sortedActivities.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center text-secondary">
                  Belum ada aktivitas. Klik "Tambah Aktivitas" untuk mulai merencanakan project timeline.
                </td>
              </tr>
            ) : (
              sortedActivities.map((act) => {
                const isChild = Boolean(act.parentId);
                const isMilestone = act.isMilestone;
                const subtasks = activities.filter(a => a.parentId === act.id);
                const hasChildren = subtasks.length > 0;
                
                return (
                  <tr 
                    key={act.id} 
                    className={`hover:bg-surface-container-low/20 transition-all ${
                      isChild ? 'bg-surface-container-lowest/30' : 'bg-surface-container-lowest font-semibold'
                    }`}
                  >
                    {/* Activity Name Column */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {isChild && (
                          <CornerDownRight className="w-4 h-4 text-secondary shrink-0 ml-2" />
                        )}
                        {isMilestone ? (
                          <div className="p-1 bg-amber-500/10 text-amber-600 border border-amber-500/20 rounded-md shrink-0">
                            <Milestone className="w-3.5 h-3.5" />
                          </div>
                        ) : null}
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <span className={`text-sm ${isChild ? 'text-on-background' : 'text-on-background font-bold'}`}>
                              {act.activityName}
                            </span>
                            {hasChildren && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 shrink-0">
                                Parent
                              </span>
                            )}
                          </div>
                          {act.feature && (
                            <span className="text-[10px] text-secondary font-medium mt-0.5">
                              Modul: {act.feature} {act.subFeature ? `› ${act.subFeature}` : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Phase Column */}
                    <td className="px-4 py-4">
                      <StatusBadge status={act.phase || 'DEVELOPMENT'} className="text-[10px]" />
                    </td>

                    {/* Mandays Column */}
                    <td className="px-4 py-4 text-center text-sm font-mono text-on-surface-variant">
                      {isMilestone ? (
                        <span className="text-secondary text-xs">-</span>
                      ) : hasChildren ? (
                        <div className="flex flex-col items-center justify-center" title={`Otomatis dihitung dari ${subtasks.length} sub-task`}>
                          <span className="font-bold text-on-background">
                            {act.mandays !== undefined ? Math.round(Number(act.mandays)) : '0'}
                          </span>
                          <span className="text-[9px] font-medium text-primary bg-primary/10 px-1 rounded whitespace-nowrap">
                            ∑ {subtasks.length} subtask
                          </span>
                        </div>
                      ) : (
                        act.mandays !== undefined ? Math.round(Number(act.mandays)) : '0'
                      )}
                    </td>

                    {/* Plan Schedule Column */}
                    <td className="px-4 py-4 w-[210px] min-w-[210px] max-w-[210px]">
                      {act.startDate || act.endDate ? (
                        <div className="flex flex-col text-xs text-secondary gap-0.5">
                          <div className="flex items-center gap-1.5" title="Jadwal Rencana (Plan)">
                            <Calendar className="w-3.5 h-3.5 text-secondary/60 shrink-0" />
                            <span className="text-[11px] font-medium text-on-surface-variant">
                              {formatDate(act.startDate, 'short')} - {formatDate(act.endDate, 'short')}
                            </span>
                          </div>
                          {act.durationDays !== undefined && (
                            <span className="font-medium text-[10px] text-secondary/60 pl-5">
                              ({act.durationDays} Hari Kalender)
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-secondary/40 font-normal">-</span>
                      )}
                    </td>

                    {/* Actual Schedule Column */}
                    {(() => {
                      if (!act.actualStart && !act.actualEnd) {
                        return (
                          <td className="px-4 py-4 w-[210px] min-w-[210px] max-w-[210px]">
                            <span className="text-xs text-secondary/40 font-normal">-</span>
                          </td>
                        );
                      }

                      const variance = getScheduleVariance(act.startDate, act.endDate, act.actualStart, act.actualEnd);

                      let cellBg = '';
                      let textColor = 'text-secondary';
                      let iconColor = 'text-primary/70';

                      if (variance.status === 'delayed') {
                        cellBg = 'bg-rose-50/80 dark:bg-rose-950/30';
                        textColor = 'text-rose-700 dark:text-rose-300 font-semibold';
                        iconColor = 'text-rose-600 dark:text-rose-400';
                      } else if (variance.status === 'early') {
                        cellBg = 'bg-emerald-50/80 dark:bg-emerald-950/30';
                        textColor = 'text-emerald-700 dark:text-emerald-300 font-semibold';
                        iconColor = 'text-emerald-600 dark:text-emerald-400';
                      } else if (variance.status === 'shifted') {
                        cellBg = 'bg-amber-50/80 dark:bg-amber-950/30';
                        textColor = 'text-amber-700 dark:text-amber-300 font-semibold';
                        iconColor = 'text-amber-600 dark:text-amber-400';
                      }

                      return (
                        <td 
                          className={`px-4 py-4 w-[210px] min-w-[210px] max-w-[210px] transition-colors ${cellBg}`} 
                          title={variance.isDifferent ? variance.details : undefined}
                        >
                          <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                            <Calendar className={`w-3.5 h-3.5 shrink-0 ${iconColor}`} />
                            <span className={`text-[11px] ${textColor}`}>
                              {formatDate(act.actualStart, 'short')} - {formatDate(act.actualEnd, 'short')}
                            </span>
                          </div>
                        </td>
                      );
                    })()}

                    {/* Resource Column */}
                    <td className="px-4 py-4">
                      {hasChildren ? (
                        <span className="text-xs text-secondary/50 font-normal italic" title="Parent task sebagai ringkasan (penugasan pada sub-task)">-</span>
                      ) : act.assignedToId ? (
                        <div className="flex items-center gap-1.5 text-xs text-on-surface-variant font-medium">
                          <User className="w-3.5 h-3.5 text-secondary shrink-0" />
                          <span className="truncate max-w-[120px]">{getMemberName(act.assignedToId)}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-secondary/40 font-normal">-</span>
                      )}
                    </td>

                    {/* Progress Column */}
                    <td className="px-4 py-4">
                      {hasChildren ? (
                        /* Parent task progress is read-only and computed from subtasks */
                        <div 
                          className="flex items-center gap-2"
                          title={`Progress otomatis dikalkulasi dari ${subtasks.length} sub-task`}
                        >
                          <div className="w-16 bg-surface-container-high rounded-full h-1.5 overflow-hidden">
                            <div 
                              className={`h-full rounded-full transition-all duration-300 ${
                                act.progressPct === 100 ? 'bg-emerald-500' : 'bg-primary'
                              }`} 
                              style={{ width: `${act.progressPct || 0}%` }}
                            ></div>
                          </div>
                          <span className={`text-xs font-bold font-mono ${
                            act.progressPct === 100 ? 'text-emerald-600' : 'text-on-background'
                          }`}>
                            {act.progressPct || 0}%
                          </span>
                          <span className="text-[9px] font-medium text-secondary/70 bg-surface-container-high px-1 rounded">
                            auto
                          </span>
                        </div>
                      ) : editingProgressId === act.id ? (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={tempProgress}
                            onChange={(e) => setTempProgress(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveInlineProgress(act.id);
                              if (e.key === 'Escape') setEditingProgressId(null);
                            }}
                            className="w-16 px-1.5 py-1 border border-primary rounded-md text-xs font-mono text-center bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                          />
                          <button
                            onClick={() => saveInlineProgress(act.id)}
                            className="p-1 bg-emerald-500 text-white rounded hover:bg-emerald-600 transition-colors"
                            title="Simpan"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => setEditingProgressId(null)}
                            className="p-1 bg-slate-200 text-slate-700 rounded hover:bg-slate-300 transition-colors"
                            title="Batal"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div 
                          className="flex items-center gap-2 group cursor-pointer"
                          onClick={() => startInlineEdit(act)}
                          title="Klik untuk ubah progress"
                        >
                          <div className="w-16 bg-surface-container-high rounded-full h-1.5 overflow-hidden">
                            <div 
                              className={`h-full rounded-full transition-all duration-300 ${
                                act.progressPct === 100 ? 'bg-emerald-500' : 'bg-primary'
                              }`} 
                              style={{ width: `${act.progressPct || 0}%` }}
                            ></div>
                          </div>
                          <span className={`text-xs font-bold font-mono group-hover:text-primary transition-colors ${
                            act.progressPct === 100 ? 'text-emerald-600' : 'text-secondary'
                          }`}>
                            {act.progressPct || 0}%
                          </span>
                        </div>
                      )}
                    </td>

                    {/* Actions Column */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end items-center gap-2">
                        {/* Add sub task (Only for parents) */}
                        {!act.parentId && !act.isMilestone && (
                          <button
                            onClick={() => onAddSubActivity(act.id)}
                            className="p-1 hover:bg-surface-container-high rounded text-secondary hover:text-primary transition-colors cursor-pointer"
                            title="Tambah Sub-Task"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => onEditActivity(act)}
                          className="p-1 hover:bg-surface-container-high rounded text-secondary hover:text-on-background transition-colors cursor-pointer"
                          title="Ubah Aktivitas"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeletingActivity({ id: act.id, name: act.activityName })}
                          className="p-1 hover:bg-surface-container-high rounded text-secondary hover:text-error transition-colors cursor-pointer"
                          title="Hapus Aktivitas"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Confirm Dialog for Activity Delete */}
      <ConfirmDialog
        isOpen={Boolean(deletingActivity)}
        onClose={() => setDeletingActivity(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Aktivitas?"
        message={`Apakah Anda yakin ingin menghapus aktivitas "${deletingActivity?.name || ''}"? Sub-aktivitas di dalamnya (jika ada) juga akan dihapus.`}
        confirmText="Ya, Hapus"
        cancelText="Batal"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
