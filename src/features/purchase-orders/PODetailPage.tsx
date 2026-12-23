import { useState, useRef, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Trash2,
  Calendar,
  Layers,
  DollarSign,
  Plus,
  AlertCircle,
  FileText,
  PieChart,
  ChevronDown,
  CheckCircle2,
  Ticket,
  Receipt,
  Pencil,
  Check,
  X,
  FileDown,
  Loader2
} from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import {
  useGetPurchaseOrder,
  useGetProjectsWithoutPO,
  useAddProjectToPO,
  useRemoveProjectFromPO,
  useUpdatePOProjectRemarks
} from '@/modules/purchase-orders/hooks/usePurchaseOrders';
import type { PurchaseOrder } from '@/modules/purchase-orders/types';
import { projectActivitiesApi } from '@/modules/projects/api/project-activities.api';
import { exportPODetailToPdf, type ProjectTimelineAttachment } from '@/shared/lib/doc-generator/poPdfGenerator';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { AuditInfo } from '@/shared/components/common/AuditInfo';
import { PageHeader } from '@/shared/components/common/PageHeader';
import { StatCard, type StatCardTone } from '@/shared/components/common/StatCard';
import { LoadingState } from '@/shared/components/common/EmptyState';

interface UnassignedProject {
  id: string;
  totalMandays: number;
  project?: {
    name: string;
  };
}

type POProjectItem = NonNullable<PurchaseOrder['poProjects']>[number];
type POSupportTicketItem = NonNullable<PurchaseOrder['supportTickets']>[number];

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

function formatShortDate(dateValue?: string | null): string {
  if (!dateValue) return '-';
  return new Date(dateValue).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const withResponse = err as { response?: { data?: { message?: string } }; message?: string };
    if (withResponse.response?.data?.message) return withResponse.response.data.message;
    if (withResponse.message) return withResponse.message;
  }
  return fallback;
}

function getProgressBarColor(remaining: number, pctUsed: number): string {
  if (remaining < 0) return 'bg-error';
  if (pctUsed >= 100) return 'bg-emerald-500';
  if (pctUsed > 85) return 'bg-amber-500';
  return 'bg-primary';
}

function getRemainingTone(remaining: number): StatCardTone {
  if (remaining < 0) return 'rose';
  if (remaining > 0) return 'amber';
  return 'emerald';
}

function getRemainingSubtitle(remaining: number): string {
  if (remaining < 0) return 'Exceeded PO quota';
  if (remaining === 0) return 'PO quota fulfilled';
  return 'Remaining unworked quota';
}

function getDiffColorClass(diff: number): string {
  if (diff < 0) return 'text-error';
  if (diff > 0) return 'text-amber-600 dark:text-amber-400';
  return 'text-emerald-600 dark:text-emerald-400';
}

interface RemarkCellProps {
  item: POProjectItem;
  isEditing: boolean;
  editingValue: string;
  isSaving: boolean;
  onStartEdit: (item: POProjectItem) => void;
  onChangeValue: (val: string) => void;
  onSave: (poProjectId: string) => void;
  onCancel: () => void;
}

function RemarkCell({
  item,
  isEditing,
  editingValue,
  isSaving,
  onStartEdit,
  onChangeValue,
  onSave,
  onCancel,
}: Readonly<RemarkCellProps>) {
  if (isEditing) {
    return (
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          aria-label="Edit project remark"
          value={editingValue}
          onChange={(e) => onChangeValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSave(item.id);
            if (e.key === 'Escape') onCancel();
          }}
          placeholder="Enter remarks..."
          className="w-full px-2 py-1 text-xs border border-outline-variant rounded-md bg-surface text-on-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
        />
        <button
          type="button"
          onClick={() => onSave(item.id)}
          disabled={isSaving}
          className="p-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 rounded-md hover:bg-emerald-500/20 cursor-pointer shrink-0"
          title="Save Remark"
          aria-label="Save remark"
        >
          <Check className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="p-1 bg-surface border border-outline-variant text-secondary hover:text-on-background rounded-md cursor-pointer shrink-0"
          title="Cancel"
          aria-label="Cancel edit"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-start justify-between gap-2 group/remark">
      <span className="leading-relaxed">{item.remarks || '-'}</span>
      <button
        type="button"
        onClick={() => onStartEdit(item)}
        className="p-1 text-secondary/60 hover:text-primary opacity-0 group-hover/remark:opacity-100 focus:opacity-100 transition-opacity cursor-pointer shrink-0"
        title="Edit Remark"
        aria-label="Edit remark"
      >
        <Pencil className="w-3 h-3" />
      </button>
    </div>
  );
}

interface AssignedProjectsCardProps {
  poProjects: POProjectItem[];
  editingRemarkId: string | null;
  editingRemarkValue: string;
  isSavingRemark: boolean;
  onStartEditRemark: (item: POProjectItem) => void;
  onChangeRemarkValue: (val: string) => void;
  onSaveRemark: (poProjectId: string) => void;
  onCancelEditRemark: () => void;
  onRemoveProject: (target: { id: string; name: string }) => void;
}

function AssignedProjectsCard({
  poProjects,
  editingRemarkId,
  editingRemarkValue,
  isSavingRemark,
  onStartEditRemark,
  onChangeRemarkValue,
  onSaveRemark,
  onCancelEditRemark,
  onRemoveProject,
}: Readonly<AssignedProjectsCardProps>) {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm overflow-hidden flex flex-col">
      <div className="px-5 py-4 border-b border-outline-variant flex justify-between items-center gap-3">
        <h2 className="text-base font-bold text-on-background flex items-center gap-2">
          <Layers className="w-4 h-4 text-primary" />
          <span>Assigned Projects</span>
        </h2>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-surface-container-high border border-outline-variant text-secondary">
          {poProjects.length} Project(s)
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-low border-b border-outline-variant text-secondary font-bold uppercase tracking-wider">
              <th className="py-3.5 px-4 min-w-[180px]">Project Name</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Allocated</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Used</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Remaining</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap min-w-[85px]">Progress</th>
              <th className="py-3.5 px-4 min-w-[180px]">Remarks</th>
              <th className="py-3.5 px-3 w-20 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/60">
            {poProjects.length > 0 ? (
              poProjects.map((item) => {
                const diff = Number(item.allocatedMandays || 0) - Number(item.actualMandays || 0);
                const projectName = item.project?.project?.name || `Project #${item.projectId}`;
                return (
                  <tr key={item.id} className="hover:bg-surface-container-low/50 transition-colors">
                    <td className="py-3.5 px-4 align-top">
                      <Link to={`/projects/${item.projectId}`} className="font-bold text-primary hover:underline">
                        {projectName}
                      </Link>
                    </td>
                    <td className="py-3.5 px-3 align-top text-center font-medium text-secondary whitespace-nowrap">
                      {item.allocatedMandays} md
                    </td>
                    <td className="py-3.5 px-3 align-top text-center font-bold text-primary whitespace-nowrap">
                      {item.actualMandays ?? 0} md
                    </td>
                    <td className={`py-3.5 px-3 align-top text-center font-bold whitespace-nowrap ${getDiffColorClass(diff)}`}>
                      {diff} md
                    </td>
                    <td className="py-3.5 px-3 align-top text-center font-mono font-semibold text-secondary whitespace-nowrap">
                      {item.progressPct ?? 0}%
                    </td>
                    <td className="py-3.5 px-4 align-top text-secondary min-w-[180px] max-w-[280px] whitespace-normal break-words">
                      <RemarkCell
                        item={item}
                        isEditing={editingRemarkId === item.id}
                        editingValue={editingRemarkValue}
                        isSaving={isSavingRemark}
                        onStartEdit={onStartEditRemark}
                        onChangeValue={onChangeRemarkValue}
                        onSave={onSaveRemark}
                        onCancel={onCancelEditRemark}
                      />
                    </td>
                    <td className="py-3.5 px-3 align-top text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveProject({ id: item.projectId, name: projectName })}
                        className="p-1.5 bg-surface border border-outline-variant hover:border-error/40 hover:bg-error/5 text-error rounded-lg transition-all shadow-2xs cursor-pointer"
                        title="Remove assignment"
                        aria-label={`Remove ${projectName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="py-10 px-4 text-center text-secondary">
                  No projects assigned to this PO yet. Use the form on the right to assign a project.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface LinkedSupportTicketsCardProps {
  supportTickets: POSupportTicketItem[];
}

function LinkedSupportTicketsCard({ supportTickets }: Readonly<LinkedSupportTicketsCardProps>) {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm overflow-hidden flex flex-col">
      <div className="px-5 py-4 border-b border-outline-variant flex justify-between items-center gap-3">
        <h2 className="text-base font-bold text-on-background flex items-center gap-2">
          <Ticket className="w-4 h-4 text-primary" />
          <span>Linked Support Tickets</span>
        </h2>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-surface-container-high border border-outline-variant text-secondary">
          {supportTickets.length} Ticket(s)
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-low border-b border-outline-variant text-secondary font-bold uppercase tracking-wider">
              <th className="py-3.5 px-4">Ticket Code</th>
              <th className="py-3.5 px-4">Application</th>
              <th className="py-3.5 px-4">Issue Title</th>
              <th className="py-3.5 px-4 text-center">Status</th>
              <th className="py-3.5 px-4 text-right">Mandays Spent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/60">
            {supportTickets.length > 0 ? (
              supportTickets.map((ticket) => (
                <tr key={ticket.id} className="hover:bg-surface-container-low/50 transition-colors">
                  <td className="py-3.5 px-4 font-mono whitespace-nowrap">
                    <Link to={`/support/${ticket.id}/timeline`} className="text-primary hover:underline font-bold">
                      {ticket.ticketCode}
                    </Link>
                  </td>
                  <td className="py-3.5 px-4 text-secondary whitespace-nowrap">
                    {ticket.applicationName || 'No Application'}
                  </td>
                  <td className="py-3.5 px-4 font-medium text-on-background max-w-[260px] truncate" title={ticket.issueTitle}>
                    {ticket.issueTitle}
                  </td>
                  <td className="py-3.5 px-4 text-center font-semibold text-secondary whitespace-nowrap">
                    {ticket.status}
                  </td>
                  <td className="py-3.5 px-4 text-right font-bold text-primary whitespace-nowrap">
                    {ticket.mandaysSpent} md{' '}
                    <span className="text-[11px] font-normal text-secondary">({ticket.hoursSpent} hrs)</span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="py-10 px-4 text-center text-secondary">
                  No support tickets linked to this Purchase Order yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface AssignProjectFormCardProps {
  projectsWithoutPo: UnassignedProject[];
  isProjectsLoading: boolean;
  isSubmitting: boolean;
  onAssign: (projectId: string, allocatedMandays: number, remarks?: string) => Promise<void>;
}

function AssignProjectFormCard({
  projectsWithoutPo,
  isProjectsLoading,
  isSubmitting,
  onAssign,
}: Readonly<AssignProjectFormCardProps>) {
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredProjects = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return projectsWithoutPo.filter((p) =>
      (p.project?.name || `Project #${p.id}`).toLowerCase().includes(query)
    );
  }, [projectsWithoutPo, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedProjectId) {
      setFormError('Please select a project first.');
      return;
    }

    const selectedProj = projectsWithoutPo.find((p) => p.id === selectedProjectId);
    if (!selectedProj) {
      setFormError('Selected project was not found.');
      return;
    }

    try {
      await onAssign(selectedProjectId, Number(selectedProj.totalMandays || 0), remarks.trim() || undefined);
      setSelectedProjectId('');
      setSearchQuery('');
      setRemarks('');
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, 'Failed to assign project.'));
    }
  };

  const isSelectDisabled = isProjectsLoading || projectsWithoutPo.length === 0;

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-5 flex flex-col gap-4">
      <h2 className="text-base font-bold text-on-background border-b border-outline-variant pb-3 flex items-center gap-2">
        <Plus className="w-4 h-4 text-primary" />
        <span>Assign Project</span>
      </h2>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {formError && (
          <div className="p-2.5 text-xs font-semibold bg-error-container/50 text-error rounded-lg border border-error/25">
            {formError}
          </div>
        )}

        <div className="flex flex-col gap-1.5 relative" ref={dropdownRef}>
          <label htmlFor="po-project-select" className="text-xs font-bold text-secondary">
            Select Project *
          </label>
          <div className="relative">
            <input
              id="po-project-select"
              type="text"
              placeholder={isProjectsLoading ? 'Loading projects...' : '-- Choose Project --'}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsDropdownOpen(true);
                setSelectedProjectId('');
              }}
              onFocus={() => setIsDropdownOpen(true)}
              className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface text-on-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all pr-8"
              disabled={isSelectDisabled}
            />
            <button
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-secondary hover:text-on-background cursor-pointer"
              disabled={isSelectDisabled}
              aria-label="Toggle project dropdown"
            >
              <ChevronDown className={cn('w-4 h-4 transition-transform', isDropdownOpen && 'rotate-180')} />
            </button>
          </div>

          {isDropdownOpen && !isSelectDisabled && (
            <div className="absolute top-full left-0 w-full mt-1 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg max-h-48 overflow-y-auto z-50 py-1">
              {filteredProjects.map((p) => {
                const label = p.project?.name || `Project #${p.id}`;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedProjectId(String(p.id));
                      setSearchQuery(label);
                      setIsDropdownOpen(false);
                      setFormError(null);
                    }}
                    className={cn(
                      'w-full text-left px-3 py-2 text-xs text-on-background hover:bg-surface-container-high cursor-pointer transition-colors flex justify-between items-center gap-2',
                      selectedProjectId === String(p.id) && 'bg-primary/10 text-primary font-bold'
                    )}
                  >
                    <span className="truncate">{label}</span>
                    <span className="text-[11px] text-secondary font-medium bg-surface-container px-1.5 py-0.5 rounded shrink-0">
                      {p.totalMandays || 0} md
                    </span>
                  </button>
                );
              })}
              {filteredProjects.length === 0 && (
                <div className="px-3 py-2 text-xs text-secondary text-center">No projects match your search</div>
              )}
            </div>
          )}

          {projectsWithoutPo.length === 0 && !isProjectsLoading && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>No unassigned active projects available.</span>
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="po-project-remarks" className="text-xs font-bold text-secondary">
            Remarks
          </label>
          <textarea
            id="po-project-remarks"
            placeholder="Optional notes..."
            rows={2}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            className="w-full px-3 py-2 border border-outline-variant rounded-lg text-xs bg-surface text-on-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting || !selectedProjectId}
          className="w-full py-2 bg-primary text-on-primary rounded-lg text-xs font-bold hover:bg-primary/90 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>{isSubmitting ? 'Assigning...' : 'Assign Project'}</span>
        </button>
      </form>
    </div>
  );
}

interface PODetailsCardProps {
  po: PurchaseOrder;
  usedMandays: number;
  remainingUsedMandays: number;
  pctUsed: number;
  progressColor: string;
}

function PODetailsCard({
  po,
  usedMandays,
  remainingUsedMandays,
  pctUsed,
  progressColor,
}: Readonly<PODetailsCardProps>) {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-5 flex flex-col gap-4">
      <h2 className="text-xs font-bold text-secondary uppercase tracking-wider flex items-center gap-1.5">
        <FileText className="w-4 h-4 text-primary" />
        <span>Details &amp; Duration</span>
      </h2>

      <div className="flex flex-col gap-3 text-xs">
        <div>
          <p className="text-[11px] font-semibold text-secondary mb-0.5">Description</p>
          <p className="text-on-background leading-relaxed">{po.description || 'No description provided.'}</p>
        </div>

        <div className="border-t border-outline-variant pt-3 flex flex-col gap-2">
          <div className="flex justify-between items-center">
            <span className="text-secondary flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Start Date</span>
            </span>
            <span className="font-semibold text-on-background">{formatShortDate(po.startDate)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-secondary flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>End Date</span>
            </span>
            <span className="font-semibold text-on-background">{formatShortDate(po.endDate)}</span>
          </div>
        </div>

        <div className="border-t border-outline-variant pt-3">
          <div className="flex justify-between text-xs mb-1.5 font-bold">
            <span className="text-secondary">Mandays Usage (Actual)</span>
            <span className={remainingUsedMandays < 0 ? 'text-error' : 'text-on-background'}>
              {pctUsed.toFixed(1)}%
            </span>
          </div>
          <div className="w-full bg-surface-container-high h-2.5 rounded-full overflow-hidden">
            <div
              className={`${progressColor} h-full rounded-full transition-all duration-300`}
              style={{ width: `${Math.min(100, pctUsed)}%` }}
            />
          </div>
          <p className="text-[11px] text-secondary mt-1.5">
            {usedMandays} md used of {po.totalMandays} md quota (Remaining: {remainingUsedMandays} md)
          </p>
        </div>
      </div>
    </div>
  );
}

export function PODetailPage() {
  const { id } = useParams<{ id: string }>();
  const poId = id || '';
  const navigate = useNavigate();

  const { data: po, isLoading: isPoLoading, refetch } = useGetPurchaseOrder(poId);
  const { data: rawProjectsWithoutPo = [], isLoading: isProjectsLoading } = useGetProjectsWithoutPO();
  const projectsWithoutPo = rawProjectsWithoutPo as UnassignedProject[];

  const addProjectMutation = useAddProjectToPO();
  const removeProjectMutation = useRemoveProjectFromPO();
  const updateRemarksMutation = useUpdatePOProjectRemarks();

  const [actionError, setActionError] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [editingRemarkId, setEditingRemarkId] = useState<string | null>(null);
  const [editingRemarkValue, setEditingRemarkValue] = useState('');
  const [projectToRemove, setProjectToRemove] = useState<{ id: string; name: string } | null>(null);

  if (isPoLoading) {
    return <LoadingState message="Loading PO details..." className="min-h-[400px]" />;
  }

  if (!po) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <AlertCircle className="w-12 h-12 text-error" />
        <h2 className="text-xl font-bold text-on-background">Purchase Order Not Found</h2>
        <button
          type="button"
          onClick={() => navigate('/purchase-orders')}
          className="px-4 py-2 bg-primary text-on-primary rounded-lg text-xs font-bold cursor-pointer"
        >
          Back to Purchase Orders
        </button>
      </div>
    );
  }

  const handleAssignProject = async (projectId: string, allocatedMandays: number, remarks?: string) => {
    await addProjectMutation.mutateAsync({
      poId,
      data: { projectId, allocatedMandays, remarks },
    });
    await refetch();
  };

  const handleSaveRemark = async (poProjectId: string) => {
    setActionError(null);
    try {
      await updateRemarksMutation.mutateAsync({
        poId,
        poProjectId,
        remarks: editingRemarkValue.trim() || null,
      });
      setEditingRemarkId(null);
      setEditingRemarkValue('');
      await refetch();
    } catch (err: unknown) {
      setActionError(getErrorMessage(err, 'Failed to update remark.'));
    }
  };

  const handleConfirmRemove = async () => {
    if (!projectToRemove) return;
    setActionError(null);
    try {
      await removeProjectMutation.mutateAsync({ poId, projectId: projectToRemove.id });
      setProjectToRemove(null);
      await refetch();
    } catch (err: unknown) {
      setActionError(getErrorMessage(err, 'Failed to remove project assignment.'));
      setProjectToRemove(null);
    }
  };

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    setActionError(null);
    try {
      const poProjectsList = po.poProjects ?? [];
      const attachments: ProjectTimelineAttachment[] = await Promise.all(
        poProjectsList.map(async (item) => {
          const activities = await projectActivitiesApi.getActivitiesByProject(item.projectId);
          return {
            projectId: item.projectId,
            projectName: item.project?.project?.name || item.project?.name || `Project #${item.projectId}`,
            allocatedMandays: Number(item.allocatedMandays || 0),
            actualMandays: Number(item.actualMandays || 0),
            progressPct: Number(item.progressPct || 0),
            remarks: item.remarks || '',
            activities,
          };
        })
      );
      exportPODetailToPdf(po, attachments);
    } catch (err: unknown) {
      setActionError(getErrorMessage(err, 'Failed to export Purchase Order PDF.'));
    } finally {
      setIsExportingPdf(false);
    }
  };

  const usedMandays = po.usedMandays ?? 0;
  const remainingUsedMandays = po.remainingUsedMandays ?? (po.totalMandays - usedMandays);
  const pctUsed = po.totalMandays > 0 ? (usedMandays / po.totalMandays) * 100 : 0;
  const progressColor = getProgressBarColor(remainingUsedMandays, pctUsed);
  const departmentSuffix = po.department?.name ? ` • Department: ${po.department.name}` : '';
  const headerDescription = `Company: ${po.company?.name || po.customer || '-'}${departmentSuffix}`;

  return (
    <div className="flex flex-col gap-6 w-full pb-12">
      <PageHeader
        title={po.poName}
        description={headerDescription}
        icon={Receipt}
        backTo="/purchase-orders"
        backLabel="Back to Purchase Orders"
        badge={
          <span className="font-mono text-xs font-bold px-2.5 py-1 bg-surface-container-high rounded-md text-secondary border border-outline-variant">
            {po.poNumber}
          </span>
        }
        actions={
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={isExportingPdf}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-primary/90 transition-colors text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
          >
            {isExportingPdf ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Exporting PDF...</span>
              </>
            ) : (
              <>
                <FileDown className="w-4 h-4" />
                <span>Export PDF</span>
              </>
            )}
          </button>
        }
      />

      {actionError && (
        <div className="p-3.5 rounded-xl bg-error-container/50 border border-error/25 text-error text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="p-1 hover:bg-error/10 rounded cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Value"
          value={formatCurrency(po.totalAmount)}
          valueClassName="text-lg xl:text-xl leading-tight tabular-nums"
          valueTitle={formatCurrency(po.totalAmount)}
          icon={DollarSign}
          tone="primary"
          variant="surface"
        />

        <StatCard
          label="Total PO Mandays"
          value={po.totalMandays}
          unit="md"
          subtitle={`Allocated (Plan): ${po.allocatedMandays ?? 0} md`}
          icon={PieChart}
          tone="blue"
          variant="surface"
        />

        <StatCard
          label="Used Mandays"
          value={usedMandays}
          unit="md"
          subtitle={`Project: ${po.usedProjectMandays ?? 0} md • Support: ${po.usedSupportMandays ?? 0} md`}
          icon={CheckCircle2}
          tone="emerald"
          variant="surface"
          accentStrip="right"
        />

        <StatCard
          label="Remaining (Owed)"
          value={remainingUsedMandays}
          unit="md"
          subtitle={getRemainingSubtitle(remainingUsedMandays)}
          icon={AlertCircle}
          tone={getRemainingTone(remainingUsedMandays)}
          variant="surface"
          accentStrip="right"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-6 min-w-0">
          <AssignedProjectsCard
            poProjects={po.poProjects ?? []}
            editingRemarkId={editingRemarkId}
            editingRemarkValue={editingRemarkValue}
            isSavingRemark={updateRemarksMutation.isPending}
            onStartEditRemark={(item) => {
              setEditingRemarkId(item.id);
              setEditingRemarkValue(item.remarks || '');
            }}
            onChangeRemarkValue={setEditingRemarkValue}
            onSaveRemark={handleSaveRemark}
            onCancelEditRemark={() => {
              setEditingRemarkId(null);
              setEditingRemarkValue('');
            }}
            onRemoveProject={setProjectToRemove}
          />

          <LinkedSupportTicketsCard supportTickets={po.supportTickets ?? []} />
        </div>

        <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-6 min-w-0">
          <AssignProjectFormCard
            projectsWithoutPo={projectsWithoutPo}
            isProjectsLoading={isProjectsLoading}
            isSubmitting={addProjectMutation.isPending}
            onAssign={handleAssignProject}
          />

          <PODetailsCard
            po={po}
            usedMandays={usedMandays}
            remainingUsedMandays={remainingUsedMandays}
            pctUsed={pctUsed}
            progressColor={progressColor}
          />
        </div>
      </div>

      <AuditInfo
        createdBy={po.createdBy}
        createdAt={po.createdAt}
        updatedBy={po.updatedBy}
        updatedAt={po.updatedAt}
      />

      <ConfirmDialog
        isOpen={Boolean(projectToRemove)}
        onClose={() => setProjectToRemove(null)}
        onConfirm={handleConfirmRemove}
        title="Remove Project from PO?"
        message={`Are you sure you want to remove project "${projectToRemove?.name || ''}" from this Purchase Order?`}
        confirmText="Yes, Remove"
        cancelText="Cancel"
        variant="warning"
        isLoading={removeProjectMutation.isPending}
      />
    </div>
  );
}
