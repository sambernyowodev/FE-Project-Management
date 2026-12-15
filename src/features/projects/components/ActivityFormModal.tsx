import React, { useState, useEffect, useMemo } from 'react';
import { X, Save, CheckSquare, AlertCircle, Layers } from 'lucide-react';
import {
  useCreateProjectActivity,
  useUpdateProjectActivity
} from '@/modules/projects/hooks/useProjectActivities';
import { useGetResourceWorkloadMap } from '@/modules/resources/hooks/useResources';
import { useGetHolidays } from '@/modules/master/holidays/hooks/useHolidays';
import { formatDateInput } from '@/shared/lib/formatter';
import {
  calculateWorkingMandays,
  calculateCalendarDays,
  isNationalHoliday,
  createHolidayMap,
  calculateParentRollupMetrics
} from '@/shared/lib/project-calculations';
import type { ProjectActivity } from '@/modules/projects/types';
import { ProjectPhase } from '@/shared/constants/enums';

const PHASE_OPTIONS = Object.values(ProjectPhase);

interface ActivityFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  activity?: ProjectActivity | null; // If provided, edit mode
  parentId?: string | null; // If provided, create sub-activity
  members: any[];
  activities: ProjectActivity[];
}

export function ActivityFormModal({
  isOpen,
  onClose,
  projectId,
  activity,
  parentId,
  members,
  activities
}: ActivityFormModalProps) {
  const isEditing = Boolean(activity);
  const createMutation = useCreateProjectActivity(projectId);
  const updateMutation = useUpdateProjectActivity(projectId);
  const { data: workloadMap = {} } = useGetResourceWorkloadMap();
  const { data: holidays = [] } = useGetHolidays();
  const holidayMap = useMemo(() => createHolidayMap(holidays), [holidays]);

  const [formData, setFormData] = useState({
    activityName: '',
    description: '',
    feature: '',
    subFeature: '',
    details: '',
    durationDays: '',
    mandays: '',
    startDate: '',
    endDate: '',
    actualStart: '',
    actualEnd: '',
    progressPct: '0',
    phase: 'DEVELOPMENT',
    assignedToId: '',
    parentId: '',
    isMilestone: false,
    sortOrder: '0'
  });

  const [error, setError] = useState('');

  const subtasksOfThisActivity = useMemo(() => {
    if (!activity) return [];
    return activities.filter(a => a.parentId === activity.id);
  }, [activity, activities]);
  const hasSubtasks = subtasksOfThisActivity.length > 0;

  useEffect(() => {
    if (isOpen) {
      setError('');
      if (activity) {
        if (hasSubtasks) {
          const rollup = calculateParentRollupMetrics(subtasksOfThisActivity);
          setFormData({
            activityName: activity.activityName || '',
            description: activity.description || '',
            feature: activity.feature || '',
            subFeature: activity.subFeature || '',
            details: activity.details || '',
            durationDays: rollup.durationDays > 0 ? String(rollup.durationDays) : '',
            mandays: String(rollup.mandays),
            startDate: rollup.startDate ? formatDateInput(rollup.startDate) : (activity.startDate ? formatDateInput(activity.startDate) : ''),
            endDate: rollup.endDate ? formatDateInput(rollup.endDate) : (activity.endDate ? formatDateInput(activity.endDate) : ''),
            actualStart: rollup.actualStart ? formatDateInput(rollup.actualStart) : (activity.actualStart ? formatDateInput(activity.actualStart) : ''),
            actualEnd: rollup.actualEnd ? formatDateInput(rollup.actualEnd) : (activity.actualEnd ? formatDateInput(activity.actualEnd) : ''),
            progressPct: String(rollup.progressPct),
            phase: activity.phase || 'DEVELOPMENT',
            assignedToId: '', // Parent task is a summary container, assignment is on subtasks
            parentId: '', // Parent task cannot have a parent
            isMilestone: activity.isMilestone || false,
            sortOrder: String(activity.sortOrder || 0)
          });
        } else {
          const calDays = (activity.startDate && activity.endDate)
            ? calculateCalendarDays(activity.startDate, activity.endDate)
            : (activity.durationDays !== undefined ? activity.durationDays : '');

          setFormData({
            activityName: activity.activityName || '',
            description: activity.description || '',
            feature: activity.feature || '',
            subFeature: activity.subFeature || '',
            details: activity.details || '',
            durationDays: calDays !== '' ? String(calDays) : '',
            mandays: activity.mandays !== undefined ? String(activity.mandays) : '',
            startDate: activity.startDate ? formatDateInput(activity.startDate) : '',
            endDate: activity.endDate ? formatDateInput(activity.endDate) : '',
            actualStart: activity.actualStart ? formatDateInput(activity.actualStart) : (activity.startDate ? formatDateInput(activity.startDate) : ''),
            actualEnd: activity.actualEnd ? formatDateInput(activity.actualEnd) : (activity.endDate ? formatDateInput(activity.endDate) : ''),
            progressPct: String(activity.progressPct || 0),
            phase: activity.phase || 'DEVELOPMENT',
            assignedToId: activity.assignedToId ? String(activity.assignedToId) : '',
            parentId: activity.parentId ? String(activity.parentId) : '',
            isMilestone: activity.isMilestone || false,
            sortOrder: String(activity.sortOrder || 0)
          });
        }
      } else {
        setFormData({
          activityName: '',
          description: '',
          feature: '',
          subFeature: '',
          details: '',
          durationDays: '',
          mandays: '',
          startDate: '',
          endDate: '',
          actualStart: '',
          actualEnd: '',
          progressPct: '0',
          phase: 'DEVELOPMENT',
          assignedToId: '',
          parentId: parentId ? String(parentId) : '',
          isMilestone: false,
          sortOrder: String(activities.length)
        });
      }
    }
  }, [isOpen, activity, parentId, activities, hasSubtasks, subtasksOfThisActivity]);

  const startHoliday = useMemo(() => isNationalHoliday(formData.startDate, holidayMap), [formData.startDate, holidayMap]);
  const endHoliday = useMemo(() => isNationalHoliday(formData.endDate, holidayMap), [formData.endDate, holidayMap]);
  const actualStartHoliday = useMemo(() => isNationalHoliday(formData.actualStart, holidayMap), [formData.actualStart, holidayMap]);
  const actualEndHoliday = useMemo(() => isNationalHoliday(formData.actualEnd, holidayMap), [formData.actualEnd, holidayMap]);

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const val = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
    
    setFormData(prev => {
      const next = { ...prev, [name]: val };
      
      // Auto-sync actual dates with plan if actual dates were not independently modified
      if (name === 'startDate' && typeof val === 'string') {
        if (!prev.actualStart || prev.actualStart === prev.startDate) {
          next.actualStart = val;
        }
      }
      if (name === 'endDate' && typeof val === 'string') {
        if (!prev.actualEnd || prev.actualEnd === prev.endDate) {
          next.actualEnd = val;
        }
      }

      // If plan start date or plan end date changed, auto-calculate duration and working mandays
      if ((name === 'startDate' || name === 'endDate') && typeof val === 'string') {
        const sDate = name === 'startDate' ? val : prev.startDate;
        const eDate = name === 'endDate' ? val : prev.endDate;

        if (sDate && eDate) {
          const calDays = calculateCalendarDays(sDate, eDate);
          const workDays = calculateWorkingMandays(sDate, eDate, holidayMap);
          if (calDays >= 0) {
            next.durationDays = String(calDays);
            next.mandays = String(workDays);
          }
        } else {
          next.durationDays = '';
        }
      }

      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validations: Tanggal selesai tidak boleh lebih kecil dari tanggal mulai
    if (formData.startDate && formData.endDate) {
      if (new Date(formData.startDate) > new Date(formData.endDate)) {
        setError('Tanggal Selesai (Plan) tidak boleh lebih kecil dari Tanggal Mulai (Plan)');
        return;
      }
    }

    if (formData.actualStart && formData.actualEnd) {
      if (new Date(formData.actualStart) > new Date(formData.actualEnd)) {
        setError('Tanggal Selesai (Actual) tidak boleh lebih kecil dari Tanggal Mulai (Actual)');
        return;
      }
    }

    const payload: any = {
      projectId,
      activityName: formData.activityName.trim(),
      description: formData.description.trim() || null,
      feature: formData.feature.trim() || null,
      subFeature: formData.subFeature.trim() || null,
      details: formData.details.trim() || null,
      durationDays: formData.durationDays !== '' ? Math.round(Number(formData.durationDays)) : 0,
      mandays: formData.mandays !== '' ? Math.round(Number(formData.mandays)) : 0,
      startDate: formData.startDate || null,
      endDate: formData.endDate || null,
      actualStart: formData.actualStart || formData.startDate || null,
      actualEnd: formData.actualEnd || formData.endDate || null,
      progressPct: Math.round(Number(formData.progressPct || 0)),
      phase: formData.phase,
      assignedToId: hasSubtasks ? null : (formData.assignedToId || null),
      parentId: hasSubtasks ? null : (formData.parentId || null),
      isMilestone: hasSubtasks ? false : formData.isMilestone,
      sortOrder: Math.round(Number(formData.sortOrder || 0))
    };

    if (isEditing && activity) {
      updateMutation.mutate(
        { id: activity.id, data: payload },
        {
          onSuccess: () => {
            onClose();
          },
          onError: (err: any) => {
            setError(err.message || 'Gagal memperbarui aktivitas');
          }
        }
      );
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => {
          onClose();
        },
        onError: (err: any) => {
          setError(err.message || 'Gagal membuat aktivitas');
        }
      });
    }
  };

  // Filter parents to avoid circular dependency
  const parentOptions = activities.filter(act => {
    if (isEditing && activity) {
      return act.id !== activity.id && !act.parentId;
    }
    return !act.parentId;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">

        {/* Header */}
        <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between bg-surface-container-low">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 text-primary rounded-lg">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-on-background">
                {isEditing ? 'Edit Aktivitas / Task' : (parentId ? 'Tambah Sub-Aktivitas' : 'Tambah Aktivitas Baru')}
              </h2>
              <p className="text-xs text-secondary">
                {isEditing ? 'Perbarui detail rencana pengerjaan aktivitas ini.' : 'Daftarkan aktivitas pekerjaan ke dalam timeline.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-surface-container-high rounded-lg text-secondary hover:text-on-background transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {hasSubtasks && (
            <div className="p-3 bg-primary/10 border border-primary/20 rounded-xl flex items-start gap-2.5 text-xs text-primary">
              <Layers className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Task ini merupakan Parent Task ({subtasksOfThisActivity.length} sub-task terdaftar)</p>
                <p className="text-secondary mt-0.5">
                  Nilai Mandays, Progres, dan Jadwal dihitung otomatis dari sub-task di bawahnya. Penugasan resource dilakukan pada level sub-task.
                </p>
              </div>
            </div>
          )}

          {/* Activity Name */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-on-background">Nama Aktivitas / Task *</label>
            <input
              type="text"
              required
              name="activityName"
              value={formData.activityName}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-outline-variant rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="e.g. Desain Database & ERD"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Parent Task Selection */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-on-background">Parent Task (Opsional)</label>
              <select
                name="parentId"
                value={formData.parentId}
                disabled={hasSubtasks}
                onChange={handleChange}
                className={`w-full px-4 py-2 border rounded-lg text-sm font-medium ${
                  hasSubtasks
                    ? 'border-outline-variant bg-surface-container-high/50 text-secondary cursor-not-allowed'
                    : 'border-outline-variant bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary'
                }`}
              >
                <option value="">-- Main Activity (Root Level) --</option>
                {parentOptions.map(act => (
                  <option key={act.id} value={act.id}>{act.activityName}</option>
                ))}
              </select>
              {hasSubtasks && (
                <span className="text-[10px] text-secondary">Aktivitas parent tidak dapat dipindahkan ke parent lain.</span>
              )}
            </div>

            {/* Phase */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-on-background">Phase / Tahapan</label>
              <select
                name="phase"
                value={formData.phase}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-outline-variant rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
              >
                {PHASE_OPTIONS.map(ph => (
                  <option key={ph} value={ph}>{ph}</option>
                ))}
              </select>
            </div>

            {/* Feature */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-on-background">Modul / Feature</label>
              <input
                type="text"
                name="feature"
                value={formData.feature}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-outline-variant rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                placeholder="e.g. Authentication"
              />
            </div>

            {/* Sub Feature */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-on-background">Sub-Feature</label>
              <input
                type="text"
                name="subFeature"
                value={formData.subFeature}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-outline-variant rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                placeholder="e.g. OAuth Google"
              />
            </div>
          </div>

          {/* Details */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-on-background">Details / Deskripsi Singkat</label>
            <input
              type="text"
              name="details"
              value={formData.details}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-outline-variant rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="e.g. Integrasi login menggunakan credential Google"
            />
          </div>

          {/* Plan Dates Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Start Date (Plan) */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-on-background flex items-center justify-between">
                <span>Tanggal Mulai (Plan)</span>
                {startHoliday && (
                  <span className="text-[11px] font-bold text-red-600 bg-red-500/10 px-2 py-0.5 rounded-md border border-red-500/20">
                    Libur: {startHoliday.name}
                  </span>
                )}
                {hasSubtasks && (
                  <span className="text-[10px] text-secondary font-medium">(Otomatis dari sub-task)</span>
                )}
              </label>
              <input
                type="date"
                name="startDate"
                value={formData.startDate}
                disabled={hasSubtasks}
                onChange={handleChange}
                onClick={(e) => !hasSubtasks && e.currentTarget.showPicker?.()}
                onKeyDown={(e) => { if (!hasSubtasks && (e.key === 'Enter' || e.key === ' ')) e.currentTarget.showPicker?.(); }}
                className={`w-full px-4 py-2 border rounded-lg text-sm transition-all ${
                  hasSubtasks
                    ? 'border-outline-variant bg-surface-container-high/50 text-secondary cursor-not-allowed'
                    : startHoliday
                    ? 'border-red-500/60 focus:ring-red-500/20 focus:border-red-500 bg-background cursor-pointer'
                    : 'border-outline-variant focus:ring-primary/20 focus:border-primary bg-background cursor-pointer'
                }`}
              />
            </div>

            {/* End Date (Plan) */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-on-background flex items-center justify-between">
                <span>Tanggal Selesai (Plan)</span>
                {endHoliday && (
                  <span className="text-[11px] font-bold text-red-600 bg-red-500/10 px-2 py-0.5 rounded-md border border-red-500/20">
                    Libur: {endHoliday.name}
                  </span>
                )}
                {hasSubtasks && (
                  <span className="text-[10px] text-secondary font-medium">(Otomatis dari sub-task)</span>
                )}
              </label>
              <input
                type="date"
                name="endDate"
                value={formData.endDate}
                disabled={hasSubtasks}
                min={formData.startDate || undefined}
                onChange={handleChange}
                onClick={(e) => !hasSubtasks && e.currentTarget.showPicker?.()}
                onKeyDown={(e) => { if (!hasSubtasks && (e.key === 'Enter' || e.key === ' ')) e.currentTarget.showPicker?.(); }}
                className={`w-full px-4 py-2 border rounded-lg text-sm transition-all ${
                  hasSubtasks
                    ? 'border-outline-variant bg-surface-container-high/50 text-secondary cursor-not-allowed'
                    : endHoliday
                    ? 'border-red-500/60 focus:ring-red-500/20 focus:border-red-500 bg-background cursor-pointer'
                    : 'border-outline-variant focus:ring-primary/20 focus:border-primary bg-background cursor-pointer'
                }`}
              />
            </div>
          </div>

          {/* Actual Dates Section */}
          <div className="p-3.5 bg-surface-container-low/60 rounded-xl border border-outline-variant/60 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-primary uppercase tracking-wider">Jadwal Aktual (Actual)</span>
              <span className="text-[11px] text-secondary">
                {hasSubtasks ? 'Otomatis mengikuti rentang aktual sub-task' : 'Default sama dengan Plan, dapat diedit terpisah'}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Start Date (Actual) */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-on-background flex items-center justify-between">
                  <span>Tanggal Mulai (Actual)</span>
                  {actualStartHoliday && (
                    <span className="text-[11px] font-bold text-red-600 bg-red-500/10 px-2 py-0.5 rounded-md border border-red-500/20">
                      Libur: {actualStartHoliday.name}
                    </span>
                  )}
                  {hasSubtasks && (
                    <span className="text-[10px] text-secondary font-medium">(Otomatis)</span>
                  )}
                </label>
                <input
                  type="date"
                  name="actualStart"
                  value={formData.actualStart}
                  disabled={hasSubtasks}
                  onChange={handleChange}
                  onClick={(e) => !hasSubtasks && e.currentTarget.showPicker?.()}
                  onKeyDown={(e) => { if (!hasSubtasks && (e.key === 'Enter' || e.key === ' ')) e.currentTarget.showPicker?.(); }}
                  className={`w-full px-4 py-2 border rounded-lg text-sm transition-all ${
                    hasSubtasks
                      ? 'border-outline-variant bg-surface-container-high/50 text-secondary cursor-not-allowed'
                      : actualStartHoliday
                      ? 'border-red-500/60 focus:ring-red-500/20 focus:border-red-500 bg-background cursor-pointer'
                      : 'border-outline-variant focus:ring-primary/20 focus:border-primary bg-background cursor-pointer'
                  }`}
                />
              </div>

              {/* End Date (Actual) */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-on-background flex items-center justify-between">
                  <span>Tanggal Selesai (Actual)</span>
                  {actualEndHoliday && (
                    <span className="text-[11px] font-bold text-red-600 bg-red-500/10 px-2 py-0.5 rounded-md border border-red-500/20">
                      Libur: {actualEndHoliday.name}
                    </span>
                  )}
                  {hasSubtasks && (
                    <span className="text-[10px] text-secondary font-medium">(Otomatis)</span>
                  )}
                </label>
                <input
                  type="date"
                  name="actualEnd"
                  value={formData.actualEnd}
                  disabled={hasSubtasks}
                  min={formData.actualStart || undefined}
                  onChange={handleChange}
                  onClick={(e) => !hasSubtasks && e.currentTarget.showPicker?.()}
                  onKeyDown={(e) => { if (!hasSubtasks && (e.key === 'Enter' || e.key === ' ')) e.currentTarget.showPicker?.(); }}
                  className={`w-full px-4 py-2 border rounded-lg text-sm transition-all ${
                    hasSubtasks
                      ? 'border-outline-variant bg-surface-container-high/50 text-secondary cursor-not-allowed'
                      : actualEndHoliday
                      ? 'border-red-500/60 focus:ring-red-500/20 focus:border-red-500 bg-background cursor-pointer'
                      : 'border-outline-variant focus:ring-primary/20 focus:border-primary bg-background cursor-pointer'
                  }`}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* Duration Days */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center">
                <label className="text-sm font-semibold text-on-background">Durasi (Hari Kalender)</label>
                <span className="text-[10px] text-secondary font-medium">(Otomatis dari Tanggal)</span>
              </div>
              <input
                type="number"
                name="durationDays"
                disabled
                value={formData.durationDays}
                className="w-full px-4 py-2 border border-outline-variant rounded-lg text-sm bg-surface-container-high/50 text-secondary cursor-not-allowed focus:outline-none"
                placeholder="Otomatis"
              />
            </div>

            {/* Mandays */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center">
                <label className="text-sm font-semibold text-on-background">Mandays (Hari Kerja)</label>
                <span className="text-[10px] text-secondary font-medium">
                  {hasSubtasks ? '(Otomatis dari total sub-task)' : '(Exclude Weekend & Libur)'}
                </span>
              </div>
              <input
                type="number"
                name="mandays"
                min="0"
                step="1"
                disabled={hasSubtasks}
                value={formData.mandays}
                onChange={handleChange}
                className={`w-full px-4 py-2 border rounded-lg text-sm font-semibold text-primary ${
                  hasSubtasks
                    ? 'border-outline-variant bg-surface-container-high/50 text-secondary cursor-not-allowed'
                    : 'border-outline-variant bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary'
                }`}
                placeholder="e.g. 3"
              />
            </div>

            {/* Assigned Resource */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-on-background flex justify-between items-center">
                <span>Resource yang Ditugaskan</span>
                {hasSubtasks && <span className="text-[10px] text-secondary font-medium">(Penugasan di Sub-task)</span>}
              </label>
              <select
                name="assignedToId"
                disabled={hasSubtasks}
                value={formData.assignedToId}
                onChange={handleChange}
                className={`w-full px-4 py-2 border rounded-lg text-sm ${
                  hasSubtasks
                    ? 'border-outline-variant bg-surface-container-high/50 text-secondary cursor-not-allowed'
                    : 'border-outline-variant bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary'
                }`}
              >
                {hasSubtasks ? (
                  <option value="">-- Parent Task (Penugasan di Sub-task) --</option>
                ) : (
                  <>
                    <option value="">-- Belum Ditugaskan --</option>
                    {Array.from(new Map(members.map(m => [m.memberId, m])).values())
                      .filter(member => member.user?.isActive !== false)
                      .map(member => {
                        const roleName = member.role?.name || 'Resource';
                        const userName = member.user?.fullName || member.user?.name || `Member ID: ${member.memberId}`;
                        const workload = workloadMap[member.memberId];
                        const workloadLabel = workload?.workloadLabel || 'Idle';
                        return (
                          <option key={member.memberId} value={member.memberId}>
                            {userName} ({roleName}) — [{workloadLabel}]
                          </option>
                        );
                      })}
                  </>
                )}
              </select>
            </div>

            {/* Progress Percentage */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center">
                <label className="text-sm font-semibold text-on-background">Progress</label>
                <span className="text-xs font-bold text-primary">
                  {formData.progressPct}% {hasSubtasks && '(Otomatis dari sub-task)'}
                </span>
              </div>
              <input
                type="range"
                name="progressPct"
                min="0"
                max="100"
                disabled={hasSubtasks}
                value={formData.progressPct}
                onChange={handleChange}
                className={`w-full accent-primary h-2 rounded-lg mt-3 ${
                  hasSubtasks
                    ? 'bg-surface-container-high/40 cursor-not-allowed opacity-60'
                    : 'bg-surface-container-high cursor-pointer'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-outline-variant pt-4">
            {/* Milestone Checkbox */}
            <div className="flex items-center gap-2 py-2">
              <input
                type="checkbox"
                id="isMilestone"
                name="isMilestone"
                disabled={hasSubtasks}
                checked={hasSubtasks ? false : formData.isMilestone}
                onChange={handleChange}
                className="w-4 h-4 rounded text-primary focus:ring-primary border-outline-variant cursor-pointer disabled:cursor-not-allowed"
              />
              <label htmlFor="isMilestone" className={`text-sm font-semibold select-none ${hasSubtasks ? 'text-secondary/50 cursor-not-allowed' : 'text-on-background cursor-pointer'}`}>
                Jadikan Milestone Project {hasSubtasks && '(Tidak berlaku untuk parent task)'}
              </label>
            </div>

            {/* Sort Order */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-on-background">Urutan Tampilan (Sort Order)</label>
              <input
                type="number"
                name="sortOrder"
                min="0"
                value={formData.sortOrder}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-outline-variant rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5 pb-2">
            <label className="text-sm font-semibold text-on-background">Deskripsi / Detail Tambahan</label>
            <textarea
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-outline-variant rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-y"
              placeholder="Catatan tambahan mengenai aktivitas ini..."
            />
          </div>

          {/* Buttons */}
          <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 border border-outline-variant text-on-surface-variant rounded-lg hover:bg-surface-container-low transition-colors text-sm font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="flex items-center gap-2 px-6 py-2 bg-primary text-on-primary rounded-lg hover:bg-primary/90 transition-colors text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isEditing ? 'Simpan Perubahan' : 'Tambah Aktivitas'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
