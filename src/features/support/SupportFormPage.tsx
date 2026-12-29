import { useState, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Trash2, Clock, Layers, Users } from 'lucide-react';
import {
  useGetSupportTicket,
  useGetTicketAssignees,
  useCreateSupportTicket,
  useUpdateSupportTicket,
  useDeleteSupportTicket,
} from '@/modules/support/hooks/useSupportTickets';
import { useGetPurchaseOrders } from '@/modules/purchase-orders/hooks/usePurchaseOrders';
import { useGetMasterProjects } from '@/modules/master/projects/hooks/useMasterProjects';
import {
  calculateMandaysFromHours,
  createInitialSupportFormState,
  deriveIssueTitle,
  mapHumStatusToTicketStatus,
  mapTicketStatusToHumStatus,
  normalizeSupportCategory,
  parseHoursValue,
  toDateInputValue,
  toDateTimeInputValue,
  toIsoTimestampOrNull,
} from '@/modules/support/utils';
import type { CreateSupportTicket, SupportCategory, SupportTicket, SupportTicketFormState } from '@/modules/support/types';
import { SupportTicketStatus } from '@/shared/constants/enums';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { AuditInfo } from '@/shared/components/common/AuditInfo';
import { CategorySelector, SearchableAppSelector } from './components/form/FormControls';
import { SupportTimingParts } from './components/form/SupportTimingParts';
import {
  HumFieldsSection,
  IssueContentCard,
  MoanaFieldsSection,
  WfcFieldsSection,
} from './components/form/SupportFormParts';

const STATUS_OPTIONS = Object.values(SupportTicketStatus);

function ticketToFormState(ticket: SupportTicket): SupportTicketFormState {
  const category = normalizeSupportCategory(ticket.supportCategory);
  const appId = ticket.applicationId || ticket.masterProjectId;

  return {
    supportCategory: category,
    projectName: ticket.application?.name || ticket.masterProject?.name || '',
    projectId: appId ? String(appId) : 'none',
    newProjectName: '',
    poId: ticket.poId || '',
    picClient: ticket.picClient || '',
    customer: ticket.customer || '',
    issueTitle: ticket.issueTitle || '',
    issueDescription: ticket.issueDescription || '',
    notes: ticket.notes || '',
    hoursSpent: String(ticket.hoursSpent ?? 0),
    status: ticket.status || SupportTicketStatus.OPEN,
    startDate: toDateInputValue(ticket.startDate || ticket.reportedAt),
    endDate: toDateInputValue(ticket.endDate || ticket.resolvedAt),
    reportedAt:
      category === 'MOANA'
        ? toDateTimeInputValue(ticket.reportedAt || ticket.startDate)
        : toDateInputValue(ticket.reportedAt || ticket.startDate),
    responseAt:
      category === 'MOANA'
        ? toDateTimeInputValue(ticket.responseAt)
        : toDateInputValue(ticket.responseAt),
    resolvedAt:
      category === 'MOANA'
        ? toDateTimeInputValue(ticket.resolvedAt || ticket.endDate)
        : toDateInputValue(ticket.resolvedAt || ticket.endDate),
    folderAttachment: ticket.folderAttachment || '',
    severity: ticket.severity || '',
    activityCategory: ticket.activityCategory || '',
    requestType: ticket.requestType || '',
    rootCause: ticket.rootCause || '',
    slaStatus: ticket.slaStatus || '',
    featureModule: ticket.featureModule || '',
    caseType: ticket.caseType || '',
    refNumber: ticket.refNumber || '',
    requesterInitial: ticket.requesterInitial || '',
    responseMethod: ticket.responseMethod || '',
  };
}

function buildPayload(
  formData: SupportTicketFormState,
  masterProjects: Array<{ id: string; name: string }>
): CreateSupportTicket {
  const selectedProj = masterProjects.find((p) => String(p.id) === formData.projectId);
  const hasExistingApp =
    Boolean(formData.projectId) &&
    formData.projectId !== 'new' &&
    formData.projectId !== 'none' &&
    Boolean(selectedProj);
  const applicationId = hasExistingApp && selectedProj ? selectedProj.id : null;
  const masterProjectName =
    formData.projectId === 'new' ? formData.newProjectName.trim() : undefined;

  const hoursSpent = parseHoursValue(formData.hoursSpent);
  const isMoana = formData.supportCategory === 'MOANA';
  const isWfc = formData.supportCategory === 'WFC';
  const isHum = formData.supportCategory === 'HUM';

  const startDate = isMoana
    ? toDateInputValue(formData.reportedAt || formData.startDate) || null
    : formData.startDate || null;
  const endDate = isMoana
    ? toDateInputValue(formData.resolvedAt || formData.endDate) || null
    : formData.endDate || null;

  return {
    applicationId,
    masterProjectId: applicationId,
    masterProjectName,
    poId: formData.poId || null,
    issueTitle: deriveIssueTitle(formData),
    issueDescription: formData.issueDescription.trim() || null,
    customer: formData.customer.trim() || null,
    picClient: formData.picClient.trim() || null,
    startDate,
    endDate,
    folderAttachment: formData.folderAttachment.trim() || null,
    hoursSpent,
    status: formData.status as CreateSupportTicket['status'],
    notes: formData.notes.trim() || null,
    supportCategory: formData.supportCategory,
    reportedAt: isWfc || isMoana ? toIsoTimestampOrNull(formData.reportedAt || startDate) : null,
    responseAt: isWfc || isMoana ? toIsoTimestampOrNull(formData.responseAt) : null,
    resolvedAt: isWfc || isMoana ? toIsoTimestampOrNull(formData.resolvedAt || endDate) : null,
    severity: formData.severity.trim() || null,
    activityCategory: isWfc || isMoana ? formData.activityCategory.trim() || null : null,
    requestType: isWfc ? formData.requestType.trim() || null : null,
    rootCause: isWfc || isMoana ? formData.rootCause.trim() || null : null,
    slaStatus: isWfc || isMoana ? formData.slaStatus.trim() || null : null,
    featureModule: isMoana ? formData.featureModule.trim() || null : null,
    caseType: isHum ? formData.caseType.trim() || null : null,
    refNumber: isHum ? formData.refNumber.trim() || null : null,
    requesterInitial: isHum ? formData.requesterInitial.trim() || null : null,
    responseMethod: isHum ? formData.responseMethod.trim() || null : null,
  };
}

export function SupportFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);

  const { data: ticket, isLoading: isTicketLoading } = useGetSupportTicket(id || '');
  const { data: assignees = [] } = useGetTicketAssignees(id || '');
  const { data: masterProjectsRes, isLoading: isMasterProjectsLoading } = useGetMasterProjects({
    perPage: 1000,
  });
  const masterProjects = useMemo(() => masterProjectsRes?.data ?? [], [masterProjectsRes?.data]);

  const { data: poData } = useGetPurchaseOrders({ perPage: 200 });
  const purchaseOrders = poData?.data || [];

  const memberTotalHours = useMemo(
    () => assignees.reduce((sum, a) => sum + Number(a.hoursSpent || 0), 0),
    [assignees]
  );

  if (isEditing && (isTicketLoading || isMasterProjectsLoading)) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
        <span className="ml-3 text-secondary">Memuat detail ticket...</span>
      </div>
    );
  }

  const formKey = isEditing && ticket ? `edit-${ticket.id}-${ticket.updatedAt || ''}` : 'create-new';

  return (
    <SupportFormContent
      key={formKey}
      id={id}
      isEditing={isEditing}
      ticket={ticket}
      memberTotalHours={assignees.length > 0 ? memberTotalHours : undefined}
      masterProjects={masterProjects}
      purchaseOrders={purchaseOrders}
    />
  );
}

interface SupportFormContentProps {
  id?: string;
  isEditing: boolean;
  ticket?: SupportTicket;
  memberTotalHours?: number;
  masterProjects: Array<{ id: string; name: string }>;
  purchaseOrders: Array<{ id: string; poNumber?: string | null; poName?: string | null }>;
}

function SupportFormContent({
  id,
  isEditing,
  ticket,
  memberTotalHours,
  masterProjects,
  purchaseOrders,
}: Readonly<SupportFormContentProps>) {
  const navigate = useNavigate();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const createMutation = useCreateSupportTicket();
  const updateMutation = useUpdateSupportTicket();
  const deleteMutation = useDeleteSupportTicket();

  const [formData, setFormData] = useState<SupportTicketFormState>(() =>
    isEditing && ticket ? ticketToFormState(ticket) : createInitialSupportFormState('WFC')
  );
  const [error, setError] = useState('');

  const handlePatch = (patch: Partial<SupportTicketFormState>) => {
    setFormData((prev) => ({ ...prev, ...patch }));
  };

  const handleCategoryChange = (nextCategory: SupportCategory) => {
    setFormData((prev) => {
      if (prev.supportCategory === nextCategory) return prev;
      const next: SupportTicketFormState = {
        ...prev,
        supportCategory: nextCategory,
      };
      if (nextCategory === 'MOANA') {
        next.reportedAt = toDateTimeInputValue(prev.reportedAt || prev.startDate);
        next.responseAt = toDateTimeInputValue(prev.responseAt);
        next.resolvedAt = toDateTimeInputValue(prev.resolvedAt || prev.endDate);
      } else if (nextCategory === 'WFC') {
        next.reportedAt = toDateInputValue(prev.reportedAt || prev.startDate);
        next.responseAt = toDateInputValue(prev.responseAt);
        next.resolvedAt = toDateInputValue(prev.resolvedAt || prev.endDate);
      } else if (nextCategory === 'HUM' && !next.responseMethod) {
        next.responseMethod = 'Remote';
      }
      return next;
    });
  };

  const handleProjectSelect = (value: string) => {
    setFormData((prev) => {
      if (value === 'new') {
        return { ...prev, projectId: 'new', projectName: prev.newProjectName || '' };
      }
      const selectedProj = masterProjects.find((p) => String(p.id) === value);
      if (selectedProj) {
        return { ...prev, projectId: value, projectName: selectedProj.name };
      }
      return { ...prev, projectId: '', projectName: '' };
    });
  };

  const validateForm = (): string | null => {
    if (formData.projectId === 'new' && !formData.newProjectName.trim()) {
      return 'Silakan isi nama aplikasi baru terlebih dahulu';
    }
    if (formData.startDate && formData.endDate && new Date(formData.startDate) > new Date(formData.endDate)) {
      return 'Tanggal selesai tidak boleh lebih kecil dari tanggal mulai';
    }
    if (
      formData.supportCategory === 'MOANA' &&
      formData.reportedAt &&
      formData.resolvedAt &&
      new Date(formData.reportedAt) > new Date(formData.resolvedAt)
    ) {
      return 'Fixing & Resolution Date tidak boleh lebih kecil dari Reported Date';
    }
    return null;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    const payload = buildPayload(formData, masterProjects);

    if (isEditing) {
      updateMutation.mutate(
        { id: id!, data: payload },
        {
          onSuccess: () => navigate('/support'),
          onError: (err: Error) => setError(err.message || 'Gagal memperbarui ticket'),
        }
      );
      return;
    }

    createMutation.mutate(payload, {
      onSuccess: (created) => navigate(`/support/${created.id}/timeline`),
      onError: (err: Error) => setError(err.message || 'Gagal membuat ticket'),
    });
  };

  const handleConfirmDelete = () => {
    deleteMutation.mutate(id!, {
      onSuccess: () => {
        setIsDeleteDialogOpen(false);
        navigate('/support');
      },
      onError: () => setIsDeleteDialogOpen(false),
    });
  };

  const displayedHours = isEditing
    ? (memberTotalHours ?? parseHoursValue(formData.hoursSpent))
    : 0;
  const mandaysPreview = calculateMandaysFromHours(displayedHours);
  const isLegacyTicket = isEditing && normalizeSupportCategory(ticket?.supportCategory) === 'GENERAL';
  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant pb-5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('/support')}
            aria-label="Kembali ke daftar support ticket"
            className="p-2 hover:bg-surface-container-low rounded-full transition-colors cursor-pointer text-secondary"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-on-background mb-1">
              {isEditing ? 'Edit Support Ticket' : 'Buat Support Ticket'}
            </h1>
            <p className="text-secondary text-sm">
              {isEditing
                ? `Ubah detail untuk ticket ${ticket?.ticketCode || ''}`
                : 'Pilih kategori WFC, Moana, atau HUM lalu lengkapi detail tiket dalam satu langkah.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isEditing && ticket && (
            <button
              type="button"
              onClick={() => navigate(`/support/${ticket.id}/timeline`)}
              className="flex items-center gap-2 px-4 py-2 border border-outline-variant text-primary rounded-lg hover:bg-surface-container-low transition-colors text-sm font-semibold shadow-sm cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>Kelola Member</span>
            </button>
          )}
          {isEditing && (
            <button
              type="button"
              onClick={() => setIsDeleteDialogOpen(true)}
              className="flex items-center gap-2 px-4 py-2 border border-error/30 text-error rounded-lg hover:bg-error/5 transition-colors text-sm font-semibold shadow-sm cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus Ticket</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 bg-error-container text-error text-sm rounded-lg border border-error/20 font-medium"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {/* Category Switcher */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6">
          <CategorySelector
            value={formData.supportCategory}
            onChange={handleCategoryChange}
            showLegacyOption={isLegacyTicket}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Main Column */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-5">
              <h2 className="text-lg font-bold text-on-background border-b border-outline-variant pb-3 flex items-center gap-2">
                <Layers className="w-5 h-5 text-primary" />
                <span>Detail Kategori &amp; Waktu</span>
              </h2>

              <SearchableAppSelector
                projectId={formData.projectId}
                newProjectName={formData.newProjectName}
                apps={masterProjects}
                onSelect={handleProjectSelect}
                onNewNameChange={(name) =>
                  handlePatch({ newProjectName: name, projectName: name })
                }
              />

              <SupportTimingParts formData={formData} onPatch={handlePatch} />

              {formData.supportCategory === 'WFC' && (
                <WfcFieldsSection formData={formData} onPatch={handlePatch} />
              )}

              {formData.supportCategory === 'MOANA' && (
                <MoanaFieldsSection formData={formData} onPatch={handlePatch} />
              )}

              {formData.supportCategory === 'HUM' && (
                <HumFieldsSection formData={formData} onPatch={handlePatch} />
              )}

              {formData.supportCategory === 'GENERAL' && (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="picClient" className="text-sm font-semibold text-on-background">
                    Client PIC
                  </label>
                  <input
                    id="picClient"
                    name="picClient"
                    type="text"
                    value={formData.picClient}
                    onChange={(e) => handlePatch({ picClient: e.target.value })}
                    placeholder="Nama PIC Client (free text)"
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
                  />
                </div>
              )}
            </div>

            <IssueContentCard formData={formData} onPatch={handlePatch} />
          </div>

          {/* Right Sidebar */}
          <div className="flex flex-col gap-6">
            {/* PO Context (Kept for ALL categories) */}
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-4">
              <h2 className="text-base font-bold text-on-background border-b border-outline-variant pb-3">
                Konteks Purchase Order
              </h2>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="poId" className="text-sm font-semibold text-on-background">
                  Purchase Order
                </label>
                <select
                  id="poId"
                  name="poId"
                  value={formData.poId}
                  onChange={(e) => handlePatch({ poId: e.target.value })}
                  className="w-full px-3 py-2.5 border border-outline-variant rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-semibold"
                >
                  <option value="">-- Tanpa PO (Opsional) --</option>
                  {purchaseOrders.map((po) => (
                    <option key={po.id} value={po.id}>
                      {po.poNumber} {po.poName ? `- ${po.poName}` : ''}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-secondary">
                  Biarkan kosong jika tiket belum terikat PO. Anda dapat memfilternya lewat filter &quot;PO Kosong&quot;.
                </span>
              </div>
            </div>

            {/* Status & Hours */}
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-4">
              <h2 className="text-base font-bold text-on-background border-b border-outline-variant pb-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary" />
                <span>Status &amp; Alokasi Waktu</span>
              </h2>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="status" className="text-sm font-semibold text-on-background">
                  Status Ticket
                </label>
                <select
                  id="status"
                  name="status"
                  value={formData.status}
                  onChange={(e) => handlePatch({ status: e.target.value })}
                  className="w-full px-3 py-2.5 border border-outline-variant rounded-lg text-sm bg-background font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                {formData.supportCategory === 'HUM' && (
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[11px] text-secondary">Shortcut HUM:</span>
                    {(['Open', 'Closed'] as const).map((humState) => {
                      const active = mapTicketStatusToHumStatus(formData.status) === humState;
                      return (
                        <button
                          key={humState}
                          type="button"
                          onClick={() =>
                            handlePatch({ status: mapHumStatusToTicketStatus(humState) })
                          }
                          className={`px-2 py-0.5 rounded text-[11px] font-bold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface border-outline-variant text-secondary hover:text-primary'
                          }`}
                        >
                          {humState}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-on-background">
                  Hours Spent (Otomatis)
                </span>
                <div className="w-full px-3 py-2.5 border border-outline-variant rounded-lg text-sm bg-surface-container-low/70 flex items-center justify-between">
                  <span className="font-mono font-bold text-on-background">
                    {displayedHours.toFixed(2)} jam
                  </span>
                  <span className="text-xs font-mono font-bold text-primary">
                    {mandaysPreview.toFixed(2)} md
                  </span>
                </div>
                <span className="text-[11px] text-secondary">
                  Otomatis dihitung dari akumulasi total jam seluruh member di menu{' '}
                  {isEditing && ticket ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/support/${ticket.id}/timeline`)}
                      className="text-primary font-semibold hover:underline cursor-pointer"
                    >
                      Kelola Member
                    </button>
                  ) : (
                    <strong>Kelola Member</strong>
                  )}
                  .
                </span>
              </div>
            </div>

            {isEditing && ticket && (
              <AuditInfo
                createdBy={ticket.createdBy}
                createdAt={ticket.createdAt}
                updatedBy={ticket.updatedBy}
                updatedAt={ticket.updatedAt}
              />
            )}

            {/* Actions */}
            <div className="flex flex-col gap-3 bg-surface-container-lowest border border-outline-variant rounded-xl p-4 shadow-sm">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full flex items-center justify-center gap-2 px-6 py-2.5 bg-primary text-on-primary rounded-lg hover:bg-primary/90 transition-colors text-sm font-bold shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isEditing ? 'Simpan Perubahan' : 'Buat Ticket'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/support')}
                className="w-full py-2.5 border border-outline-variant text-on-surface-variant rounded-lg hover:bg-surface-container-low transition-colors text-sm font-bold cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      </form>

      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Hapus Support Ticket?"
        message={`Apakah Anda yakin ingin menghapus tiket "${ticket?.ticketCode || ''}"? Seluruh alokasi jam dan riwayat tiket ini akan dibersihkan.`}
        confirmText="Ya, Hapus Ticket"
        cancelText="Batal"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
