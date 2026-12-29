import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Layers, Loader2, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { supportApi } from '@/modules/support/api/support.api';
import { SupportTicketStatus } from '@/shared/constants/enums';
import { cn } from '@/shared/lib/utils';

const STATUS_OPTIONS = Object.values(SupportTicketStatus);

interface PurchaseOrderOption {
  id: string;
  poNumber?: string | null;
  poName?: string | null;
}

interface BulkUpdateSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedIds: string[];
  totalFilteredCount: number;
  filterQuery: {
    sort?: string;
    search?: string;
    filter?: string;
  };
  purchaseOrders: PurchaseOrderOption[];
  onSuccess: (message: string) => void;
}

export function BulkUpdateSupportModal({
  isOpen,
  onClose,
  selectedIds,
  totalFilteredCount,
  filterQuery,
  purchaseOrders,
  onSuccess,
}: Readonly<BulkUpdateSupportModalProps>) {
  const queryClient = useQueryClient();
  const hasSelection = selectedIds.length > 0;

  const [scope, setScope] = useState<'filtered' | 'selected'>(
    hasSelection ? 'selected' : 'filtered'
  );
  const [updatePo, setUpdatePo] = useState(true);
  const [poId, setPoId] = useState('');
  const [updateStatus, setUpdateStatus] = useState(false);
  const [status, setStatus] = useState<string>(SupportTicketStatus.CLOSED);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const activeScope = hasSelection ? scope : 'filtered';
  const targetCount = activeScope === 'selected' ? selectedIds.length : totalFilteredCount;

  const handleClose = () => {
    setErrorMsg('');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!updatePo && !updateStatus) {
      setErrorMsg('Pilih minimal satu perubahan (Purchase Order atau Status Ticket).');
      return;
    }

    if (targetCount === 0) {
      setErrorMsg('Tidak ada tiket yang sesuai untuk diperbarui.');
      return;
    }

    setIsSubmitting(true);
    try {
      let targetIds = selectedIds;
      if (activeScope === 'filtered') {
        const filteredRows = await supportApi.getTicketsForExport({
          sort: filterQuery.sort,
          search: filterQuery.search,
          filter: filterQuery.filter,
          category: 'ALL',
        });
        targetIds = filteredRows.map((t) => t.id);
      }

      if (targetIds.length === 0) {
        setErrorMsg('Tidak ada data tiket yang cocok dengan filter saat ini.');
        return;
      }

      const patch: { poId?: string | null; status?: string } = {};
      if (updatePo) patch.poId = poId || null;
      if (updateStatus) patch.status = status;

      const updatedCount = await supportApi.bulkUpdateTickets(targetIds, patch);
      await queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
      await queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });

      const changes: string[] = [];
      if (updatePo) {
        const poLabel = poId
          ? purchaseOrders.find((p) => p.id === poId)?.poNumber || 'PO dipilih'
          : 'PO Kosong';
        changes.push(`PO → ${poLabel}`);
      }
      if (updateStatus) {
        changes.push(`Status → ${status}`);
      }

      onSuccess(`Berhasil memperbarui ${updatedCount} tiket (${changes.join(', ')}).`);
      handleClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal melakukan bulk update tiket.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-outline-variant bg-surface-container-low">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 text-primary border border-primary/20 rounded-lg">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-on-background">Bulk Update PO &amp; Status</h3>
              <p className="text-xs text-secondary">
                Perbarui beberapa tiket support sekaligus sesuai hasil filter atau pilihan Anda.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup modal bulk update"
            className="p-1.5 hover:bg-surface-container-high rounded-full transition-colors text-secondary cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => { void handleSubmit(e); }} className="p-6 flex flex-col gap-5">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-error/25 bg-error-container text-error text-xs font-semibold"
            >
              {errorMsg}
            </div>
          )}

          {/* Scope Selector */}
          <fieldset className="flex flex-col gap-2">
            <legend className="text-xs font-bold uppercase tracking-wider text-secondary mb-1">
              Target Tiket
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label
                className={cn(
                  'flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors',
                  activeScope === 'filtered'
                    ? 'border-primary bg-primary/5'
                    : 'border-outline-variant hover:bg-surface-container-low/60'
                )}
              >
                <input
                  type="radio"
                  name="bulkUpdateScope"
                  value="filtered"
                  checked={activeScope === 'filtered'}
                  onChange={() => setScope('filtered')}
                  className="mt-0.5 accent-primary"
                />
                <div className="text-xs">
                  <span className="font-bold text-on-background block">Semua hasil filter</span>
                  <span className="text-secondary">{totalFilteredCount} tiket</span>
                </div>
              </label>

              <label
                className={cn(
                  'flex items-start gap-2.5 rounded-lg border p-3 transition-colors',
                  hasSelection ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed',
                  activeScope === 'selected'
                    ? 'border-primary bg-primary/5'
                    : 'border-outline-variant hover:bg-surface-container-low/60'
                )}
              >
                <input
                  type="radio"
                  name="bulkUpdateScope"
                  value="selected"
                  disabled={!hasSelection}
                  checked={activeScope === 'selected'}
                  onChange={() => setScope('selected')}
                  className="mt-0.5 accent-primary"
                />
                <div className="text-xs">
                  <span className="font-bold text-on-background block">Hanya yang dipilih</span>
                  <span className="text-secondary">{selectedIds.length} tiket dicentang</span>
                </div>
              </label>
            </div>
          </fieldset>

          {/* PO Field Toggle */}
          <div className="flex flex-col gap-2 rounded-lg border border-outline-variant p-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={updatePo}
                onChange={(e) => setUpdatePo(e.target.checked)}
                className="rounded border-outline-variant accent-primary"
              />
              <span className="text-sm font-bold text-on-background">Update Purchase Order (PO)</span>
            </label>

            {updatePo && (
              <div className="pt-1">
                <label htmlFor="bulk-po-select" className="sr-only">
                  Pilih Purchase Order
                </label>
                <select
                  id="bulk-po-select"
                  value={poId}
                  onChange={(e) => setPoId(e.target.value)}
                  className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-semibold"
                >
                  <option value="">-- Kosongkan PO (Tanpa PO) --</option>
                  {purchaseOrders.map((po) => (
                    <option key={po.id} value={po.id}>
                      {po.poNumber} {po.poName ? `- ${po.poName}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Status Field Toggle */}
          <div className="flex flex-col gap-2 rounded-lg border border-outline-variant p-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={updateStatus}
                onChange={(e) => setUpdateStatus(e.target.checked)}
                className="rounded border-outline-variant accent-primary"
              />
              <span className="text-sm font-bold text-on-background">Update Status Ticket</span>
            </label>

            {updateStatus && (
              <div className="pt-1">
                <label htmlFor="bulk-status-select" className="sr-only">
                  Pilih Status Ticket
                </label>
                <select
                  id="bulk-status-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-semibold"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Warning Banner */}
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Aksi ini akan memperbarui <strong>{targetCount} tiket</strong> sekaligus di database. Pastikan filter atau pilihan Anda sudah benar.
            </span>
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 border border-outline-variant rounded-lg text-xs font-bold text-secondary hover:bg-surface-container-low cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || targetCount === 0 || (!updatePo && !updateStatus)}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-primary text-on-primary rounded-lg text-xs font-bold hover:bg-primary/90 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Update {targetCount} Tiket</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
