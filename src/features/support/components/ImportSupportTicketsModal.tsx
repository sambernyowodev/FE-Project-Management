import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { supportApi } from '@/modules/support/api/support.api';
import { SUPPORT_CATEGORY_OPTIONS } from '@/modules/support/constants';
import {
  downloadSupportImportTemplate,
  parseSupportImportExcel,
  type ImportableSupportCategory,
  type ParsedSupportImportRow,
  type SupportImportReferenceData,
} from '@/modules/support/utils/supportExcelImporter';
import type { CreateSupportTicket, SupportTicket } from '@/modules/support/types';
import { cn } from '@/shared/lib/utils';

interface ImportSupportTicketsModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCategory?: ImportableSupportCategory;
  existingTickets: SupportTicket[];
  referenceData: SupportImportReferenceData;
  onSuccess: (summary: string) => void;
}

function buildImportPayload(
  row: ParsedSupportImportRow,
  referenceData: SupportImportReferenceData
): CreateSupportTicket {
  const matchedApp = row.appName
    ? referenceData.apps.find((a) => a.name.trim().toLowerCase() === row.appName.trim().toLowerCase())
    : undefined;
  const matchedPo = row.poNumber
    ? referenceData.pos.find(
        (p) => (p.poNumber || '').trim().toLowerCase() === row.poNumber.trim().toLowerCase()
      )
    : undefined;

  return {
    ticketCode: row.ticketCode || undefined,
    supportCategory: row.category,
    applicationId: matchedApp?.id ?? null,
    masterProjectId: matchedApp?.id ?? null,
    masterProjectName: !matchedApp && row.appName ? row.appName : undefined,
    poId: matchedPo?.id ?? null,
    picClient: row.picClient || null,
    issueTitle: row.issueTitle || 'Support Ticket',
    issueDescription: row.issueDescription || null,
    notes: row.notes || null,
    status: row.status as CreateSupportTicket['status'],
    startDate: row.startDate || null,
    endDate: row.endDate || null,
    reportedAt: row.reportedAt,
    responseAt: row.responseAt,
    resolvedAt: row.resolvedAt,
    severity: row.severity || null,
    activityCategory: row.activityCategory || null,
    requestType: row.requestType || null,
    rootCause: row.rootCause || null,
    slaStatus: row.slaStatus || null,
    featureModule: row.featureModule || null,
    caseType: row.caseType || null,
    refNumber: row.refNumber || null,
    requesterInitial: row.requesterInitial || null,
    responseMethod: row.responseMethod || null,
  };
}

async function syncImportedAssignees(
  ticketId: string,
  row: ParsedSupportImportRow,
  referenceData: SupportImportReferenceData
): Promise<void> {
  if (row.picNames.length === 0) return;

  const existingAssignees = await supportApi.getTicketAssignees(ticketId);
  const existingMemberIds = new Set(existingAssignees.map((a) => a.memberId));
  const perMemberHours = row.hoursSpent > 0
    ? Number((row.hoursSpent / row.picNames.length).toFixed(2))
    : 0;

  for (const name of row.picNames) {
    const normalized = name.trim().toLowerCase();
    const matchedMember = referenceData.members.find(
      (m) =>
        m.fullName.trim().toLowerCase() === normalized ||
        (m.email || '').trim().toLowerCase() === normalized
    );
    if (!matchedMember || existingMemberIds.has(matchedMember.id)) continue;

    await supportApi.addTicketAssignee(ticketId, {
      supportTicketId: ticketId,
      memberId: matchedMember.id,
      userId: matchedMember.id,
      hoursSpent: perMemberHours,
      status: row.status === 'CLOSED' ? 'CLOSED' : 'OPEN',
      startDate: row.startDate || null,
      endDate: row.endDate || null,
    });
    existingMemberIds.add(matchedMember.id);
  }
}

export function ImportSupportTicketsModal({
  isOpen,
  onClose,
  defaultCategory = 'WFC',
  existingTickets,
  referenceData,
  onSuccess,
}: Readonly<ImportSupportTicketsModalProps>) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [category, setCategory] = useState<ImportableSupportCategory>(defaultCategory);
  const [rows, setRows] = useState<ParsedSupportImportRow[]>([]);
  const [duplicateMode, setDuplicateMode] = useState<'upsert' | 'skip'>('upsert');
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const validRows = rows.filter((r) => r.errors.length === 0);
  const errorRowCount = rows.filter((r) => r.errors.length > 0).length;
  const duplicateCount = rows.filter((r) => r.isDuplicate).length;

  const handleClose = () => {
    setRows([]);
    setErrorMsg('');
    setProgressText('');
    onClose();
  };

  const handleDownloadTemplate = async () => {
    setErrorMsg('');
    setIsDownloadingTemplate(true);
    try {
      const allCategoryTickets = await supportApi.getTicketsForExport({ category });
      downloadSupportImportTemplate(category, allCategoryTickets, referenceData);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat template Excel.');
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setIsParsing(true);
    try {
      const freshTickets = await supportApi.getTicketsForExport({ category: 'ALL' });
      const parsed = await parseSupportImportExcel(file, category, freshTickets);
      if (parsed.length === 0) {
        setErrorMsg('Tidak ada baris data yang ditemukan pada file Excel.');
        setRows([]);
      } else {
        setRows(parsed);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses file Excel.');
      setRows([]);
    } finally {
      setIsParsing(false);
    }
  };

  const handleRemoveRow = (rowKey: string) => {
    setRows((prev) => prev.filter((item) => item.rowKey !== rowKey));
  };

  const handleImport = async () => {
    if (validRows.length === 0) {
      setErrorMsg('Tidak ada baris valid yang dapat diimport.');
      return;
    }

    setErrorMsg('');
    setIsImporting(true);
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    try {
      for (let idx = 0; idx < validRows.length; idx++) {
        const row = validRows[idx];
        setProgressText(`Memproses ${idx + 1} dari ${validRows.length} tiket...`);

        if (row.isDuplicate && row.existingTicketId && duplicateMode === 'skip') {
          skippedCount++;
          continue;
        }

        const payload = buildImportPayload(row, referenceData);
        let savedTicket: SupportTicket;

        if (row.isDuplicate && row.existingTicketId) {
          savedTicket = await supportApi.updateTicket(row.existingTicketId, payload);
          updatedCount++;
        } else {
          savedTicket = await supportApi.createTicket(payload);
          createdCount++;
        }

        await syncImportedAssignees(savedTicket.id, row, referenceData);
      }

      await queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
      await queryClient.invalidateQueries({ queryKey: ['support-ticket-assignees'] });

      onSuccess(
        `Import ${category} selesai: ${createdCount} baru, ${updatedCount} diperbarui` +
          (skippedCount > 0 ? `, ${skippedCount} dilewati.` : '.')
      );
      handleClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat import Excel.');
    } finally {
      setIsImporting(false);
      setProgressText('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xl w-full max-w-6xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-outline-variant bg-surface-container-low">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 text-primary border border-primary/20 rounded-lg">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-on-background">Import Support Ticket dari Excel</h3>
              <p className="text-xs text-secondary">
                Unduh template per kategori, isi atau ubah data (berdasarkan Ticket Code), lalu upload kembali.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup modal import"
            className="p-1.5 hover:bg-surface-container-high rounded-full transition-colors text-secondary cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category + Actions Bar */}
        <div className="px-6 py-4 border-b border-outline-variant flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-secondary mr-1">Kategori:</span>
            {SUPPORT_CATEGORY_OPTIONS.map((opt) => {
              const cat = opt.value as ImportableSupportCategory;
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  disabled={isImporting}
                  onClick={() => {
                    setCategory(cat);
                    setRows([]);
                    setErrorMsg('');
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer disabled:opacity-50',
                    active
                      ? opt.badgeClass
                      : 'bg-surface border-outline-variant text-secondary hover:text-on-background'
                  )}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isDownloadingTemplate || isImporting}
              onClick={() => {
                void handleDownloadTemplate();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-outline-variant bg-surface rounded-lg text-xs font-bold text-on-background hover:bg-surface-container-low transition-colors cursor-pointer disabled:opacity-50"
            >
              {isDownloadingTemplate ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 text-primary" />
              )}
              <span>Download Template {category}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => {
                void handleFileSelected(e);
              }}
              className="hidden"
            />
            <button
              type="button"
              disabled={isParsing || isImporting}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-primary text-on-primary rounded-lg text-xs font-bold hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isParsing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>Upload File Excel</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mx-6 mt-4 p-3 rounded-lg border border-error/25 bg-error-container text-error text-xs font-semibold"
          >
            {errorMsg}
          </div>
        )}

        {/* Duplicate Mode Banner */}
        {duplicateCount > 0 && (
          <div className="mx-6 mt-4 px-4 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Terdeteksi <strong>{duplicateCount} tiket</strong> dengan Ticket Code yang sudah ada di database.
              </span>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-on-background">
                <input
                  type="radio"
                  name="supportDuplicateMode"
                  value="upsert"
                  checked={duplicateMode === 'upsert'}
                  onChange={() => setDuplicateMode('upsert')}
                  className="accent-primary"
                />
                <span>Update Existing</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-on-background">
                <input
                  type="radio"
                  name="supportDuplicateMode"
                  value="skip"
                  checked={duplicateMode === 'skip'}
                  onChange={() => setDuplicateMode('skip')}
                  className="accent-primary"
                />
                <span>Lewati</span>
              </label>
            </div>
          </div>
        )}

        {/* Preview Body */}
        <div className="flex-1 overflow-auto p-6">
          {rows.length === 0 ? (
            <div className="border-2 border-dashed border-outline-variant rounded-xl py-16 text-center text-secondary flex flex-col items-center gap-2">
              <FileSpreadsheet className="w-10 h-10 text-secondary/40" />
              <p className="text-sm font-bold text-on-background">Belum ada file Excel yang diupload</p>
              <p className="text-xs max-w-md">
                Klik <strong>Download Template {category}</strong> untuk mendapatkan format kolom terbaru (termasuk data existing kategori {category} jika tersedia, agar mudah di-update kembali).
              </p>
              <p className="text-[11px] text-secondary/80 mt-1">
                Data referensi aktif: {existingTickets.length} tiket dimuat • {referenceData.apps.length} aplikasi • {referenceData.pos.length} PO • {referenceData.members.length} member.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-outline-variant rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low border-b border-outline-variant text-secondary font-bold uppercase tracking-wider">
                    <th className="px-3 py-2.5">Baris</th>
                    <th className="px-3 py-2.5">Aksi</th>
                    <th className="px-3 py-2.5">Ticket Code</th>
                    <th className="px-3 py-2.5">Aplikasi</th>
                    <th className="px-3 py-2.5">PO</th>
                    <th className="px-3 py-2.5">Tanggal</th>
                    <th className="px-3 py-2.5">Issue / Case</th>
                    <th className="px-3 py-2.5">PIC (Member)</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {rows.map((row) => {
                    const hasError = row.errors.length > 0;
                    let actionLabel = 'Baru';
                    let actionClass = 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25';
                    if (hasError) {
                      actionLabel = 'Invalid';
                      actionClass = 'bg-error-container text-error border-error/25';
                    } else if (row.isDuplicate) {
                      actionLabel = duplicateMode === 'upsert' ? 'Update' : 'Lewati';
                      actionClass = 'bg-amber-500/10 text-amber-800 border-amber-500/25';
                    }

                    return (
                      <tr key={row.rowKey} className="hover:bg-surface-container-low/40">
                        <td className="px-3 py-2 font-mono text-secondary">{row.rowIndex}</td>
                        <td className="px-3 py-2">
                          <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap', actionClass)}>
                            {actionLabel}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono whitespace-nowrap">
                          {row.ticketCode || <span className="italic text-secondary">Auto</span>}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">{row.appName || '-'}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{row.poNumber || '-'}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{row.startDate || '-'}</td>
                        <td className="px-3 py-2 max-w-[260px]">
                          <p className="truncate font-medium text-on-background" title={row.issueDescription || row.issueTitle}>
                            {row.issueTitle || '-'}
                          </p>
                          {hasError && (
                            <p className="text-[10px] text-error font-semibold mt-0.5">
                              {row.errors.join(', ')}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {row.picNames.length > 0 ? row.picNames.join(', ') : '-'}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap font-semibold">{row.status}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.rowKey)}
                            aria-label={`Hapus baris ${row.rowIndex}`}
                            className="p-1 text-secondary hover:text-error cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-secondary flex items-center gap-3">
            {rows.length > 0 && (
              <>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {validRows.length} valid
                </span>
                {errorRowCount > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold text-error">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {errorRowCount} error
                  </span>
                )}
              </>
            )}
            {progressText && <span className="text-primary font-semibold">{progressText}</span>}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isImporting}
              className="px-4 py-2 border border-outline-variant rounded-lg text-xs font-bold text-secondary hover:bg-surface-container-high cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={validRows.length === 0 || isImporting}
              onClick={() => {
                void handleImport();
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-primary text-on-primary rounded-lg text-xs font-bold hover:bg-primary/90 cursor-pointer disabled:opacity-50"
            >
              {isImporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>Import {validRows.length} Tiket</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
