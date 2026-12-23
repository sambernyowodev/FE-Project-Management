import { useState, useEffect, useRef, useMemo } from 'react';
import type { ChangeEvent, SubmitEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Save, Trash2, Calendar, Link as LinkIcon, User, Layers, CalendarDays, AlertCircle, X } from 'lucide-react';
import {
  useGetProject,
  useCreateProject,
  useUpdateProject,
  useDeleteProject
} from '@/modules/projects/hooks/useProjects';
import type { Project, CreateProject } from '@/modules/projects/types';
import { useGetMasterProjects, useCreateMasterProject } from '@/modules/master/projects/hooks/useMasterProjects';
import type { MasterProject } from '@/modules/master/projects/types';
import { useGetUsers } from '@/modules/master/users/hooks/useUsers';
import type { User as MemberUser } from '@/modules/master/users/types';
import { useGetPurchaseOrders } from '@/modules/purchase-orders/hooks/usePurchaseOrders';
import { useGetCompanies } from '@/modules/master/companies/hooks/useCompanies';
import { useGetDepartments } from '@/modules/master/departments/hooks/useDepartments';
import { useGetBusinessOwners } from '@/modules/master/business-owners/hooks/useBusinessOwners';
import { useGetHolidays } from '@/modules/master/holidays/hooks/useHolidays';
import type { Holiday } from '@/modules/master/holidays/types';
import {
  calculateWorkingMandays,
  calculateCalendarDays,
  isNationalHoliday,
  createHolidayMap
} from '@/shared/lib/project-calculations';
import { ProjectStatus } from '@/shared/constants/enums';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { PageHeader } from '@/shared/components/common/PageHeader';
import { LoadingState } from '@/shared/components/common/EmptyState';
import { AuditInfo } from '@/shared/components/common/AuditInfo';

const STATUS_OPTIONS = Object.values(ProjectStatus);

interface ProjectFormState {
  name: string;
  description: string;
  companyId: string;
  departmentId: string;
  businessOwnerId: string;
  picClient: string;
  picInternal: string;
  platform: string;
  customer: string;
  status: string;
  timelineRemark: string;
  startDate: string;
  endDate: string;
  duration: string;
  totalMandays: string;
  progressPct: string;
  repositoryLink: string;
  timelineLink: string;
  remarks: string;
  poId: string;
  isBilled: boolean;
}

type ProjectMutationPayload = Omit<CreateProject, 'projectCode'> & {
  projectCode?: string;
  applicationId?: string | null;
  projectId?: string | null;
  poId?: string;
  companyId?: string;
  departmentId?: string;
  businessOwnerId?: string;
  platform?: string;
  description?: string;
  isBilled?: boolean;
};

function buildInitialFormData(project?: Project | null): ProjectFormState {
  if (!project) {
    return {
      name: '',
      description: '',
      companyId: '',
      departmentId: '',
      businessOwnerId: '',
      picClient: '',
      picInternal: '',
      platform: '',
      customer: '',
      status: ProjectStatus.PLANNING,
      timelineRemark: '',
      startDate: '',
      endDate: '',
      duration: '',
      totalMandays: '',
      progressPct: '0',
      repositoryLink: '',
      timelineLink: '',
      remarks: '',
      poId: '',
      isBilled: false,
    };
  }

  const sDate = project.startDate ? project.startDate.split('T')[0] : '';
  const eDate = project.endDate ? project.endDate.split('T')[0] : '';
  const calDays = sDate && eDate ? calculateCalendarDays(sDate, eDate) : '';

  return {
    name: project.name || '',
    description: project.description || '',
    companyId: project.companyId || '',
    departmentId: project.departmentId || '',
    businessOwnerId: project.businessOwnerId || '',
    picClient: project.picClient || '',
    picInternal: project.picInternal || '',
    platform: project.platform || '',
    customer: project.customer || '',
    status: project.status || ProjectStatus.PLANNING,
    timelineRemark: project.timelineRemark || '',
    startDate: sDate,
    endDate: eDate,
    duration: calDays ? String(calDays) : '',
    totalMandays: project.totalMandays !== undefined && project.totalMandays !== null ? String(project.totalMandays) : '',
    progressPct: project.progressPct !== undefined && project.progressPct !== null ? String(project.progressPct) : '0',
    repositoryLink: project.repositoryLink || '',
    timelineLink: project.timelineLink || '',
    remarks: project.remarks || '',
    poId: project.poId || '',
    isBilled: Boolean(project.isBilled),
  };
}

function getInitialMasterId(project?: Project | null): string {
  if (!project) return '';
  if (project.applicationId) return String(project.applicationId);
  if (project.projectId) return String(project.projectId);
  return 'none';
}

function getSelectedApplicationLabel(
  selectedMasterId: string,
  masterProjects: MasterProject[],
  isEditing: boolean,
  project?: Project | null
): string {
  if (selectedMasterId === 'new') return '+ Add New Application';
  if (selectedMasterId === 'none') return '-- No Application --';
  const found = masterProjects.find((mp) => String(mp.id) === selectedMasterId);
  if (found) return found.name;
  if (isEditing && project) return project.application?.name || '-- No Application --';
  return '-- Select Application (Optional) --';
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg) return msg;
  }
  return fallback;
}

interface ApplicationSelectorProps {
  selectedMasterId: string;
  masterProjects: MasterProject[];
  isEditing: boolean;
  project?: Project | null;
  onSelect: (value: string) => void;
}

function ApplicationSelector({
  selectedMasterId,
  masterProjects,
  isEditing,
  project,
  onSelect,
}: Readonly<ApplicationSelectorProps>) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredApps = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return masterProjects.filter(
      (mp) =>
        mp.name.toLowerCase().includes(q) ||
        (mp.applicationCode || mp.projectCode || '').toLowerCase().includes(q)
    );
  }, [masterProjects, searchQuery]);

  const handleChoose = (val: string) => {
    onSelect(val);
    setIsOpen(false);
    setSearchQuery('');
  };

  const buttonLabel = getSelectedApplicationLabel(selectedMasterId, masterProjects, isEditing, project);

  return (
    <div className="flex flex-col gap-2" ref={containerRef}>
      <label htmlFor="application-selector-btn" className="text-sm font-semibold text-on-background">
        Nama Aplikasi
      </label>
      <div className="relative">
        <button
          id="application-selector-btn"
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface font-semibold text-left flex justify-between items-center cursor-pointer"
        >
          <span className={selectedMasterId && selectedMasterId !== 'none' ? 'text-on-background' : 'text-secondary'}>
            {buttonLabel}
          </span>
          <span className="text-secondary text-xs">▼</span>
        </button>

        {isOpen && (
          <div className="absolute z-50 left-0 right-0 mt-1 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg flex flex-col p-2 gap-2 max-h-80">
            <input
              type="text"
              aria-label="Search applications"
              placeholder="Search application..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-1.5 border border-outline-variant rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface"
            />
            <div className="overflow-y-auto flex flex-col max-h-48 gap-1">
              <button
                type="button"
                onClick={() => handleChoose('none')}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-surface-container-low text-secondary font-medium rounded transition-colors cursor-pointer ${
                  selectedMasterId === 'none' ? 'bg-surface-container-high font-bold' : ''
                }`}
              >
                -- No Application --
              </button>

              <button
                type="button"
                onClick={() => handleChoose('new')}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-surface-container-low text-primary font-bold rounded transition-colors cursor-pointer ${
                  selectedMasterId === 'new' ? 'bg-surface-container-high' : ''
                }`}
              >
                + Add New Application
              </button>

              {filteredApps.length > 0 ? (
                filteredApps.map((mp) => (
                  <button
                    key={mp.id}
                    type="button"
                    onClick={() => handleChoose(String(mp.id))}
                    className={`w-full px-3 py-2 text-left text-sm hover:bg-surface-container-low rounded transition-colors cursor-pointer ${
                      selectedMasterId === String(mp.id) ? 'bg-surface-container-high font-bold' : ''
                    }`}
                  >
                    {mp.name}
                  </button>
                ))
              ) : (
                <div className="px-3 py-2 text-xs text-secondary text-center">No applications found</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface InternalPicSelectorProps {
  value: string;
  activeMembers: MemberUser[];
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onSelectMember: (fullName: string) => void;
}

function InternalPicSelector({
  value,
  activeMembers,
  onChange,
  onSelectMember,
}: Readonly<InternalPicSelectorProps>) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredPics = useMemo(
    () => activeMembers.filter((m) => m.fullName.toLowerCase().includes(value.toLowerCase())),
    [activeMembers, value]
  );

  return (
    <div className="flex flex-col gap-2" ref={containerRef}>
      <label htmlFor="picInternal" className="text-sm font-semibold text-on-background">
        PIC Internal
      </label>
      <div className="relative">
        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary" />
        <input
          id="picInternal"
          name="picInternal"
          type="text"
          value={value}
          onChange={onChange}
          onFocus={() => setIsOpen(true)}
          className="w-full pl-10 pr-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface"
          placeholder="Search or select internal PIC..."
          autoComplete="off"
        />

        {isOpen && (
          <div className="absolute z-50 left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg">
            {filteredPics.length > 0 ? (
              filteredPics.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    onSelectMember(member.fullName);
                    setIsOpen(false);
                  }}
                  className="w-full px-4 py-2 text-left text-sm hover:bg-surface-container-low text-on-surface transition-colors cursor-pointer"
                >
                  <div className="font-medium">{member.fullName}</div>
                  <div className="text-xs text-secondary">{member.email}</div>
                </button>
              ))
            ) : (
              <div className="px-4 py-3 text-sm text-secondary text-center">No active members found</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface ProjectScheduleSidebarProps {
  isEditing: boolean;
  formData: ProjectFormState;
  startHoliday: Holiday | null;
  endHoliday: Holiday | null;
  onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  onToggleBilled: (checked: boolean) => void;
}

function ProjectScheduleSidebar({
  isEditing,
  formData,
  startHoliday,
  endHoliday,
  onChange,
  onToggleBilled,
}: Readonly<ProjectScheduleSidebarProps>) {
  return (
    <div className="flex flex-col gap-6">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-6">
        <h2 className="text-lg font-bold text-on-background border-b border-outline-variant pb-3 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-primary" />
          <span>Timeline &amp; Status</span>
        </h2>

        <div className="flex flex-col gap-5">
          {isEditing && (
            <>
              <div className="flex flex-col gap-2">
                <label htmlFor="status" className="text-sm font-semibold text-on-background">Status</label>
                <select
                  id="status"
                  name="status"
                  value={formData.status}
                  onChange={onChange}
                  className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface font-semibold"
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <label htmlFor="progressPct" className="text-sm font-semibold text-on-background">
                    Progress ({formData.progressPct}%)
                  </label>
                  <span className="text-[11px] text-secondary font-medium">(Auto from Timeline)</span>
                </div>
                <input
                  id="progressPct"
                  name="progressPct"
                  type="range"
                  min="0"
                  max="100"
                  disabled
                  value={formData.progressPct}
                  className="w-full accent-primary h-2 bg-surface-container-high rounded-lg opacity-60 cursor-not-allowed"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="timelineRemark" className="text-sm font-semibold text-on-background">Timeline Remark</label>
                <input
                  id="timelineRemark"
                  name="timelineRemark"
                  type="text"
                  value={formData.timelineRemark}
                  onChange={onChange}
                  className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface"
                  placeholder="e.g. On Track, Behind Schedule"
                />
              </div>
            </>
          )}

          <div className="border-t border-outline-variant pt-4 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-secondary uppercase tracking-wider">Planned Schedule</h3>

            <div className="flex flex-col gap-2">
              <label htmlFor="startDate" className="text-sm font-semibold text-on-background flex items-center justify-between">
                <span>Start Date</span>
                {startHoliday && (
                  <span className="text-[11px] font-bold text-error bg-error/10 px-2 py-0.5 rounded-md border border-error/20">
                    Holiday: {startHoliday.name}
                  </span>
                )}
              </label>
              <input
                id="startDate"
                name="startDate"
                type="date"
                value={formData.startDate}
                onChange={onChange}
                className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 bg-surface transition-all ${
                  startHoliday
                    ? 'border-error/60 focus:ring-error/20 focus:border-error'
                    : 'border-outline-variant focus:ring-primary/20 focus:border-primary'
                }`}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="endDate" className="text-sm font-semibold text-on-background flex items-center justify-between">
                <span>End Date</span>
                {endHoliday && (
                  <span className="text-[11px] font-bold text-error bg-error/10 px-2 py-0.5 rounded-md border border-error/20">
                    Holiday: {endHoliday.name}
                  </span>
                )}
              </label>
              <input
                id="endDate"
                name="endDate"
                type="date"
                value={formData.endDate}
                min={formData.startDate || undefined}
                onChange={onChange}
                onClick={(e) => e.currentTarget.showPicker?.()}
                className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 bg-surface transition-all ${
                  endHoliday
                    ? 'border-error/60 focus:ring-error/20 focus:border-error'
                    : 'border-outline-variant focus:ring-primary/20 focus:border-primary'
                }`}
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center">
                <label htmlFor="duration" className="text-sm font-semibold text-on-background">Duration (Calendar Days)</label>
                <span className="text-[10px] text-secondary font-medium">(Auto from Dates)</span>
              </div>
              <input
                id="duration"
                name="duration"
                type="number"
                disabled
                value={formData.duration}
                className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm bg-surface-container-high/50 text-secondary cursor-not-allowed focus:outline-none"
                placeholder="Auto"
              />
            </div>

            <div className="border-t border-outline-variant pt-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-secondary uppercase tracking-wider">Billing Status</h3>
                {formData.isBilled ? (
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                    Billed
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                    Unbilled
                  </span>
                )}
              </div>
              <label className="flex items-center gap-3 p-3 bg-surface-container-low border border-outline-variant rounded-xl cursor-pointer hover:bg-surface-container transition-colors">
                <input
                  type="checkbox"
                  name="isBilled"
                  checked={formData.isBilled}
                  onChange={(e) => onToggleBilled(e.target.checked)}
                  className="w-4 h-4 rounded text-primary focus:ring-primary border-outline-variant cursor-pointer accent-primary"
                />
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-on-background">Already Billed</span>
                  <span className="text-xs text-secondary">Mark if this project has been invoiced to the client</span>
                </div>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ProjectFormContentProps {
  id?: string;
  isEditing: boolean;
  project?: Project | null;
}

function ProjectFormContent({ id, isEditing, project }: Readonly<ProjectFormContentProps>) {
  const navigate = useNavigate();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: masterProjectsRes } = useGetMasterProjects({ perPage: 1000 });
  const masterProjects = useMemo(() => masterProjectsRes?.data ?? [], [masterProjectsRes?.data]);

  const createMutation = useCreateProject();
  const updateMutation = useUpdateProject();
  const deleteMutation = useDeleteProject();
  const createMasterMutation = useCreateMasterProject();

  const { data: poRes } = useGetPurchaseOrders({ perPage: 100 });
  const purchaseOrders = poRes?.data ?? [];

  const [selectedMasterId, setSelectedMasterId] = useState<string>(() => getInitialMasterId(project));
  const [newAppName, setNewAppName] = useState('');
  const [formData, setFormData] = useState<ProjectFormState>(() => buildInitialFormData(project));

  const { data: usersRes } = useGetUsers({ perPage: 100 });
  const activeMembers = useMemo(
    () => (usersRes?.data ?? []).filter((u) => u.isActive),
    [usersRes?.data]
  );

  const { data: companies = [] } = useGetCompanies();
  const { data: holidays = [] } = useGetHolidays();
  const holidayMap = useMemo(() => createHolidayMap(holidays), [holidays]);

  const { data: departments = [] } = useGetDepartments(formData.companyId || undefined);
  const { data: rawBusinessOwners = [] } = useGetBusinessOwners({
    companyId: formData.companyId || undefined,
    departmentId: formData.departmentId || undefined,
  });

  const businessOwners = useMemo(() => {
    if (!formData.companyId || !formData.departmentId) return [];
    return rawBusinessOwners.filter((b) => {
      const matchesDept = b.departmentId === formData.departmentId;
      const matchesComp =
        !formData.companyId ||
        b.department?.companyId === formData.companyId ||
        b.department?.company?.id === formData.companyId ||
        departments.some((d) => d.id === b.departmentId && (!d.companyId || d.companyId === formData.companyId));
      return matchesDept && matchesComp;
    });
  }, [formData.companyId, formData.departmentId, rawBusinessOwners, departments]);

  const startHoliday = useMemo(() => isNationalHoliday(formData.startDate, holidayMap), [formData.startDate, holidayMap]);
  const endHoliday = useMemo(() => isNationalHoliday(formData.endDate, holidayMap), [formData.endDate, holidayMap]);

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };

      if (name === 'startDate' || name === 'endDate') {
        const sDate = name === 'startDate' ? value : prev.startDate;
        const eDate = name === 'endDate' ? value : prev.endDate;

        if (sDate && eDate) {
          const calDays = calculateCalendarDays(sDate, eDate);
          const workDays = calculateWorkingMandays(sDate, eDate, holidayMap);
          if (calDays >= 0) {
            next.duration = String(calDays);
            next.totalMandays = String(workDays);
          }
        } else {
          next.duration = '';
        }
      }

      return next;
    });
  };

  const handleMasterSelection = (value: string) => {
    setSelectedMasterId(value);

    if (value === 'new') {
      setNewAppName('');
      return;
    }

    if (value && value !== 'none') {
      const selectedMaster = masterProjects.find((mp) => String(mp.id) === value);
      if (selectedMaster) {
        setFormData((prev) => ({
          ...prev,
          platform: selectedMaster.platform || prev.platform,
        }));
      }
    }
  };

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (selectedMasterId === 'new' && !newAppName.trim()) {
      setFormError('Please enter the New Application Name first.');
      return;
    }

    if (!formData.name.trim()) {
      setFormError('Please enter the Project Name.');
      return;
    }

    if (formData.startDate && formData.endDate && new Date(formData.startDate) > new Date(formData.endDate)) {
      setFormError('Project End Date cannot be earlier than Start Date.');
      return;
    }

    try {
      let targetProjectId: string | null = null;

      if (selectedMasterId === 'new') {
        const newMaster = await createMasterMutation.mutateAsync({
          name: newAppName.trim(),
          description: formData.description || undefined,
          platform: formData.platform || undefined,
        });
        targetProjectId = newMaster.id;
      } else if (selectedMasterId && selectedMasterId !== 'none') {
        targetProjectId = selectedMasterId;
      }

      const parsedMandays = formData.totalMandays
        ? Math.round(Number(String(formData.totalMandays).replace(',', '.')))
        : undefined;

      const dataToSend: ProjectMutationPayload = {
        applicationId: targetProjectId,
        projectId: targetProjectId,
        name: formData.name.trim(),
        description: formData.description,
        companyId: formData.companyId || undefined,
        departmentId: formData.departmentId || undefined,
        businessOwnerId: formData.businessOwnerId || undefined,
        picClient: formData.picClient || undefined,
        picInternal: formData.picInternal || undefined,
        platform: formData.platform || undefined,
        customer: formData.customer || undefined,
        startDate: formData.startDate || undefined,
        endDate: formData.endDate || undefined,
        totalMandays: parsedMandays,
        status: formData.status as CreateProject['status'],
        timelineRemark: formData.timelineRemark || undefined,
        repositoryLink: formData.repositoryLink || undefined,
        timelineLink: formData.timelineLink || undefined,
        remarks: formData.remarks || undefined,
        poId: formData.poId || undefined,
        isBilled: formData.isBilled,
      };

      if (isEditing && id) {
        updateMutation.mutate(
          { id, data: dataToSend },
          {
            onSuccess: () => navigate('/projects'),
            onError: (err) => setFormError(getErrorMessage(err, 'Failed to update project.')),
          }
        );
      } else {
        createMutation.mutate(dataToSend, {
          onSuccess: () => navigate('/projects'),
          onError: (err) => setFormError(getErrorMessage(err, 'Failed to create project.')),
        });
      }
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, 'Failed to save project.'));
    }
  };

  const handleConfirmDelete = () => {
    if (!id) return;
    deleteMutation.mutate(id, {
      onSuccess: () => {
        setIsDeleteDialogOpen(false);
        navigate('/projects');
      },
      onError: () => {
        setIsDeleteDialogOpen(false);
      },
    });
  };

  const isPlatformLocked = selectedMasterId !== 'new' && selectedMasterId !== '' && selectedMasterId !== 'none';

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full pb-12">
      <PageHeader
        title={isEditing ? 'Edit Project' : 'Create Project'}
        description={
          isEditing
            ? 'Update enterprise project settings, dates, and repositories.'
            : 'Register a new project in the system.'
        }
        icon={Layers}
        backTo="/projects"
        backLabel="Back to Projects"
        actions={
          isEditing ? (
            <>
              <button
                type="button"
                onClick={() => navigate(`/projects/${id}/timeline`)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-primary/10 text-primary border border-primary/25 rounded-lg hover:bg-primary/20 transition-all text-xs font-bold shadow-sm cursor-pointer"
                title="Open Project Timeline & Gantt"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Timeline &amp; Gantt</span>
              </button>
              <button
                type="button"
                onClick={() => setIsDeleteDialogOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-surface border border-error/30 text-error rounded-lg hover:bg-error/5 transition-colors text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                disabled={deleteMutation.isPending}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Project</span>
              </button>
            </>
          ) : undefined
        }
      />

      {formError && (
        <div className="p-3.5 rounded-xl bg-error-container/50 border border-error/25 text-error text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
          <button
            type="button"
            onClick={() => setFormError(null)}
            className="p-1 hover:bg-error/10 rounded cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Info Card */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-6">
              <h2 className="text-lg font-bold text-on-background border-b border-outline-variant pb-3 flex items-center gap-2">
                <Layers className="w-5 h-5 text-primary" />
                <span>General Information</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <ApplicationSelector
                  selectedMasterId={selectedMasterId}
                  masterProjects={masterProjects}
                  isEditing={isEditing}
                  project={project}
                  onSelect={handleMasterSelection}
                />

                {selectedMasterId === 'new' && (
                  <div className="flex flex-col gap-2">
                    <label htmlFor="newAppName" className="text-sm font-semibold text-primary">
                      Nama Aplikasi Baru *
                    </label>
                    <input
                      id="newAppName"
                      type="text"
                      required
                      value={newAppName}
                      onChange={(e) => setNewAppName(e.target.value)}
                      className="w-full px-4 py-2.5 border border-primary/50 ring-2 ring-primary/10 rounded-lg text-sm bg-surface font-semibold"
                      placeholder="e.g. Polaris, HCM Web, Digipos"
                    />
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  <label htmlFor="name" className="text-sm font-semibold text-on-background">Project Name *</label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface"
                    placeholder="e.g. Polaris Sprint 6, Leave Module Revamp..."
                  />
                </div>

                {/* Company */}
                <div className="flex flex-col gap-2">
                  <label htmlFor="companyId" className="text-sm font-semibold text-on-background">
                    Customer / Company
                  </label>
                  <select
                    id="companyId"
                    name="companyId"
                    value={formData.companyId}
                    onChange={(e) => {
                      const companyId = e.target.value;
                      const selectedComp = companies.find((c) => c.id === companyId);
                      setFormData((prev) => ({
                        ...prev,
                        companyId,
                        departmentId: '',
                        businessOwnerId: '',
                        customer: selectedComp ? selectedComp.name : prev.customer,
                      }));
                    }}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface"
                  >
                    <option value="">-- Select Company --</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                {/* Department */}
                <div className="flex flex-col gap-2">
                  <label htmlFor="departmentId" className="text-sm font-semibold text-on-background">
                    Department *
                  </label>
                  <select
                    id="departmentId"
                    name="departmentId"
                    required
                    disabled={!formData.companyId}
                    value={formData.departmentId}
                    onChange={(e) => {
                      const departmentId = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        departmentId,
                        businessOwnerId: '',
                      }));
                    }}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface disabled:bg-surface-container-low disabled:opacity-70"
                  >
                    <option value="">
                      {formData.companyId ? '-- Select Department --' : '-- Select Company First --'}
                    </option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>

                {/* Business Owner */}
                <div className="flex flex-col gap-2">
                  <label htmlFor="businessOwnerId" className="text-sm font-semibold text-on-background">
                    Business Owner (PIC Client)
                  </label>
                  <select
                    id="businessOwnerId"
                    name="businessOwnerId"
                    disabled={!formData.departmentId}
                    value={formData.businessOwnerId}
                    onChange={(e) => {
                      const businessOwnerId = e.target.value;
                      const selectedBo = businessOwners.find((b) => b.id === businessOwnerId);
                      setFormData((prev) => ({
                        ...prev,
                        businessOwnerId,
                        picClient: selectedBo ? selectedBo.name : prev.picClient,
                      }));
                    }}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface disabled:bg-surface-container-low disabled:opacity-70"
                  >
                    <option value="">
                      {formData.departmentId ? '-- Select Business Owner --' : '-- Select Department First --'}
                    </option>
                    {businessOwners.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} {b.title ? `(${b.title})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <InternalPicSelector
                  value={formData.picInternal}
                  activeMembers={activeMembers}
                  onChange={handleChange}
                  onSelectMember={(fullName) => setFormData((prev) => ({ ...prev, picInternal: fullName }))}
                />

                <div className="flex flex-col gap-2">
                  <label htmlFor="platform" className="text-sm font-semibold text-on-background">Platform</label>
                  <input
                    id="platform"
                    name="platform"
                    type="text"
                    disabled={isPlatformLocked}
                    value={formData.platform}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface disabled:bg-surface-container-low disabled:opacity-80"
                    placeholder="e.g. Web & Mobile App"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <label htmlFor="totalMandays" className="text-sm font-semibold text-on-background">
                      Total Mandays (Plan)
                    </label>
                    <span className="text-[10px] text-secondary font-medium">(Excludes Weekends &amp; Holidays)</span>
                  </div>
                  <input
                    id="totalMandays"
                    name="totalMandays"
                    type="number"
                    step="1"
                    min="0"
                    value={formData.totalMandays}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface font-semibold text-primary"
                    placeholder="e.g. 120"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="poId" className="text-sm font-semibold text-on-background">Purchase Order</label>
                  <select
                    id="poId"
                    name="poId"
                    value={formData.poId}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-semibold"
                  >
                    <option value="">-- Select Purchase Order (Optional) --</option>
                    {purchaseOrders.map((po) => (
                      <option key={po.id} value={po.id}>
                        {po.poNumber} {po.poName ? `- ${po.poName}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="description" className="text-sm font-semibold text-on-background">Description</label>
                <textarea
                  id="description"
                  name="description"
                  rows={4}
                  value={formData.description}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface resize-y"
                  placeholder="Detailed description of the project scope and goals..."
                />
              </div>
            </div>

            {isEditing && (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-6">
                <h2 className="text-lg font-bold text-on-background border-b border-outline-variant pb-3 flex items-center gap-2">
                  <LinkIcon className="w-5 h-5 text-primary" />
                  <span>References &amp; Links</span>
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="flex flex-col gap-2">
                    <label htmlFor="repositoryLink" className="text-sm font-semibold text-on-background">Repository Link</label>
                    <input
                      id="repositoryLink"
                      name="repositoryLink"
                      type="url"
                      value={formData.repositoryLink}
                      onChange={handleChange}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface"
                      placeholder="e.g. https://github.com/org/repo"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor="timelineLink" className="text-sm font-semibold text-on-background">External Timeline Link</label>
                    <input
                      id="timelineLink"
                      name="timelineLink"
                      type="url"
                      value={formData.timelineLink}
                      onChange={handleChange}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface"
                      placeholder="e.g. https://trello.com/board"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="remarks" className="text-sm font-semibold text-on-background">Remarks</label>
                  <textarea
                    id="remarks"
                    name="remarks"
                    rows={2}
                    value={formData.remarks}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-surface resize-y"
                    placeholder="General remarks or notes..."
                  />
                </div>
              </div>
            )}
          </div>

          <ProjectScheduleSidebar
            isEditing={isEditing}
            formData={formData}
            startHoliday={startHoliday}
            endHoliday={endHoliday}
            onChange={handleChange}
            onToggleBilled={(checked) => setFormData((prev) => ({ ...prev, isBilled: checked }))}
          />
        </div>

        {isEditing && project && (
          <AuditInfo
            createdBy={project.createdBy}
            createdAt={project.createdAt}
            updatedBy={project.updatedBy}
            updatedAt={project.updatedAt}
          />
        )}

        <div className="flex justify-end gap-3 bg-surface-container-lowest border border-outline-variant rounded-xl p-4 shadow-sm">
          <button
            type="button"
            onClick={() => navigate('/projects')}
            className="px-5 py-2 border border-outline-variant text-secondary hover:text-on-background rounded-lg hover:bg-surface-container-low transition-colors text-xs font-bold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending || updateMutation.isPending}
            className="flex items-center gap-2 px-5 py-2 bg-primary text-on-primary rounded-lg hover:bg-primary/90 transition-colors text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isEditing ? 'Save Changes' : 'Create Project'}</span>
          </button>
        </div>
      </form>

      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Project?"
        message={`Are you sure you want to delete project "${project?.name || ''}" (${project?.projectCode || ''})? All activities and member allocations will be permanently removed.`}
        confirmText="Yes, Delete Project"
        cancelText="Cancel"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}

export function ProjectFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const { data: project, isLoading: isProjectLoading } = useGetProject(id || '');

  if (isEditing && isProjectLoading) {
    return <LoadingState message="Loading project details..." className="min-h-[400px]" />;
  }

  return (
    <ProjectFormContent
      key={isEditing ? (project?.id ?? id) : 'new'}
      id={id}
      isEditing={isEditing}
      project={project}
    />
  );
}
