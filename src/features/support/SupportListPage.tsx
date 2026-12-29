import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Edit,
  FileSpreadsheet,
  Layers,
  Loader2,
  TicketCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  useDeleteSupportTicket,
  useGetSupportTickets,
} from '@/modules/support/hooks/useSupportTickets';
import { supportApi } from '@/modules/support/api/support.api';
import {
  exportSupportTicketsToExcel,
  type SupportExcelExportMode,
} from '@/modules/support/utils/supportExcelExporter';
import { getStartOfCurrentYearDateInput, getSupportCategoryMeta, getTodayDateInput } from '@/modules/support/utils';
import type { ImportableSupportCategory } from '@/modules/support/utils/supportExcelImporter';
import {
  GENERAL_CATEGORY_META,
  SUPPORT_CATEGORY_OPTIONS,
} from '@/modules/support/constants';
import { useGetPurchaseOrders } from '@/modules/purchase-orders/hooks/usePurchaseOrders';
import { useGetMasterProjects } from '@/modules/master/projects/hooks/useMasterProjects';
import { useGetUsers } from '@/modules/master/users/hooks/useUsers';
import { ImportSupportTicketsModal } from './components/ImportSupportTicketsModal';
import { BulkUpdateSupportModal } from './components/BulkUpdateSupportModal';
import { StatusBadge } from '@/shared/components/common/StatusBadge';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { PageHeader } from '@/shared/components/common/PageHeader';
import DataTable, { type ColumnDef } from '@/shared/components/DataTable';
import type { SupportTicket } from '@/modules/support/types';
import type { ColumnFiltersState, SortingState } from '@tanstack/react-table';
import { SupportTicketStatus } from '@/shared/constants/enums';
import { formatDate } from '@/shared/lib/formatter';
import { cn } from '@/shared/lib/utils';

const CATEGORY_FILTER_OPTIONS = [
  ...SUPPORT_CATEGORY_OPTIONS.map((c) => ({ label: c.shortLabel, value: c.value })),
  { label: GENERAL_CATEGORY_META.shortLabel, value: GENERAL_CATEGORY_META.value },
];

const EXPORT_MENU_ITEMS: Array<{ mode: SupportExcelExportMode; label: string; description: string }> = [
  { mode: 'WFC', label: 'Export WFC (.xlsx)', description: 'Format WFC + SLA Reference + Summary' },
  { mode: 'MOANA', label: 'Export Moana (.xlsx)', description: 'Format Moana (DateTime & Feature)' },
  { mode: 'HUM', label: 'Export HUM (.xlsx)', description: 'Format HUM (Case Type & Method)' },
  { mode: 'ALL', label: 'Export Semua Kategori', description: '1 file Excel Multi-Sheet' },
];

interface ExportExcelMenuProps {
  isExporting: boolean;
  onExport: (mode: SupportExcelExportMode) => void;
}

function ExportExcelMenu({ isExporting, onExport }: Readonly<ExportExcelMenuProps>) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        disabled={isExporting}
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-3 py-2 border border-emerald-600/30 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300 rounded-lg hover:bg-emerald-600/15 transition-all text-xs font-bold shadow-sm disabled:opacity-60 cursor-pointer"
        title="Export Excel per kategori"
      >
        {isExporting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <FileSpreadsheet className="w-3.5 h-3.5" />
        )}
        <span>Export Excel</span>
        <ChevronDown className="w-3.5 h-3.5" />
      </button>

      {isOpen && (
        <div className="absolute right-0 z-50 mt-1.5 w-64 rounded-xl border border-outline-variant bg-surface-container-lowest shadow-lg p-1.5 flex flex-col gap-0.5">
          {EXPORT_MENU_ITEMS.map((item) => (
            <button
              key={item.mode}
              type="button"
              onClick={() => {
                setIsOpen(false);
                onExport(item.mode);
              }}
              className="w-full px-3 py-2 text-left rounded-lg hover:bg-surface-container-low transition-colors cursor-pointer"
            >
              <span className="block text-xs font-bold text-on-background">{item.label}</span>
              <span className="block text-[11px] text-secondary">{item.description}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface DateRangeFilter {
  from?: string;
  to?: string;
}

function getDateRangeFilter(val: unknown): DateRangeFilter {
  if (typeof val === 'object' && val !== null) {
    return val as DateRangeFilter;
  }
  return {};
}

export function SupportListPage() {
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<string | undefined>(undefined);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(() => [
    {
      id: 'startDate',
      value: {
        from: getStartOfCurrentYearDateInput(),
        to: getTodayDateInput(),
      },
    },
  ]);
  const [deletingTicket, setDeletingTicket] = useState<{ id: string; code: string } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isBulkUpdateOpen, setIsBulkUpdateOpen] = useState(false);
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [exportNotice, setExportNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const filterObject: Record<string, unknown> = {};
  for (const f of columnFilters) {
    filterObject[f.id] = f.value;
  }
  const filterString = Object.keys(filterObject).length > 0 ? JSON.stringify(filterObject) : undefined;

  const { data, isLoading, refetch } = useGetSupportTickets({
    page: currentPage,
    perPage: 10,
    sort,
    search,
    filter: filterString,
  });

  const { data: poData } = useGetPurchaseOrders({ perPage: 200 });
  const purchaseOrders = poData?.data || [];

  const { data: masterAppsData } = useGetMasterProjects({ perPage: 1000 });
  const masterApps = masterAppsData?.data || [];

  const { data: usersData } = useGetUsers({ perPage: 500 });
  const memberOptions = (usersData?.data || []).map((u) => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email,
  }));

  const poFilterOptions = [
    { label: 'Tanpa PO (PO Kosong)', value: 'null' },
    { label: 'Sudah Ada PO', value: 'not_null' },
    ...purchaseOrders.map((po) => ({
      label: po.poNumber || '-',
      value: po.id,
    })),
  ];

  const appFilterOptions = [
    { label: 'No Application', value: 'null' },
    ...masterApps.map((app) => ({
      label: app.name,
      value: app.id,
    })),
  ];

  const deleteMutation = useDeleteSupportTicket();

  const tickets = data?.data || [];
  const totalItems = data?.meta?.total || 0;

  const selectedTicketIds = Object.entries(rowSelection)
    .filter(([, selected]) => selected)
    .map(([rowIdx]) => tickets[Number(rowIdx)]?.id)
    .filter((id): id is string => Boolean(id));

  const activeCategoryFilter = (filterObject.supportCategory as string) || '';
  const isEmptyPoFilterActive = filterObject.poId === 'null';
  const dateRangeFilter = getDateRangeFilter(filterObject.startDate);

  const setQuickFilter = (id: string, value: unknown) => {
    setColumnFilters((prev) => {
      const rest = prev.filter((item) => item.id !== id);
      if (value === undefined || value === null || value === '') return rest;
      return [...rest, { id, value }];
    });
    setCurrentPage(1);
  };

  const handleDateRangeChange = (bound: 'from' | 'to', nextVal: string) => {
    const nextFrom = bound === 'from' ? nextVal || undefined : dateRangeFilter.from;
    let nextTo = bound === 'to' ? nextVal || undefined : dateRangeFilter.to;
    if (nextFrom && nextTo && nextFrom > nextTo) {
      nextTo = nextFrom;
    }
    const nextRange = nextFrom || nextTo ? { from: nextFrom, to: nextTo } : undefined;
    setQuickFilter('startDate', nextRange);
  };

  const handleSortChange = (sortingState: SortingState) => {
    if (sortingState.length > 0) {
      const { id, desc } = sortingState[0];
      setSort(desc ? `-${id}` : id);
    } else {
      setSort(undefined);
    }
  };

  const handleFilterChange = (filterState: ColumnFiltersState) => {
    setColumnFilters(filterState);
    setCurrentPage(1);
  };

  const handleExportExcel = async (mode: SupportExcelExportMode) => {
    setExportNotice(null);
    setIsExporting(true);
    try {
      const exportRows = await supportApi.getTicketsForExport({
        sort,
        search,
        filter: filterString,
        category: mode,
      });

      const { filename, count } = exportSupportTicketsToExcel(exportRows, mode);
      setExportNotice({
        type: 'success',
        message: `Berhasil export ${count} tiket ke ${filename}`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal export file Excel.';
      setExportNotice({ type: 'error', message });
    } finally {
      setIsExporting(false);
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingTicket) return;
    deleteMutation.mutate(deletingTicket.id, {
      onSuccess: () => {
        setDeletingTicket(null);
        void refetch();
      },
      onError: () => {
        setDeletingTicket(null);
      },
    });
  };

  const columns: ColumnDef<SupportTicket, unknown>[] = [
    {
      id: 'ticketCode',
      header: 'Ticket Code',
      accessorKey: 'ticketCode',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-secondary">{row.original.ticketCode}</span>
      ),
    },
    {
      id: 'supportCategory',
      header: 'Kategori',
      accessorKey: 'supportCategory',
      meta: {
        filterOptions: CATEGORY_FILTER_OPTIONS,
      },
      cell: ({ row }) => {
        const meta = getSupportCategoryMeta(row.original.supportCategory);
        return (
          <span
            className={cn(
              'px-2 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center uppercase whitespace-nowrap',
              meta.badgeClass
            )}
          >
            {meta.shortLabel}
          </span>
        );
      },
    },
    {
      id: 'applicationId',
      header: 'Nama Aplikasi',
      accessorKey: 'projectName',
      meta: {
        filterOptions: appFilterOptions,
      },
      cell: ({ row }) => {
        const appName = row.original.application?.name || row.original.projectName;
        if (appName) {
          return <span className="font-semibold text-on-background">{appName}</span>;
        }
        return (
          <span className="text-xs italic text-secondary bg-surface-container-low px-2 py-0.5 rounded">
            Tanpa Aplikasi
          </span>
        );
      },
    },
    {
      id: 'poId',
      header: 'PO Number',
      accessorKey: 'poNumber',
      meta: {
        filterOptions: poFilterOptions,
      },
      cell: ({ row }) =>
        row.original.poNumber ? (
          <span className="font-semibold text-secondary">{row.original.poNumber}</span>
        ) : (
          <span className="text-[11px] italic text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded">
            PO Kosong
          </span>
        ),
    },
    {
      id: 'startDate',
      header: 'Date',
      accessorKey: 'startDate',
      meta: {
        filterType: 'dateRange',
      },
      cell: ({ row }) => (
        <span className="text-secondary">{formatDate(row.original.startDate, 'short')}</span>
      ),
    },
    {
      id: 'hoursSpent',
      header: 'Hours Spent',
      accessorKey: 'hoursSpent',
      meta: { className: 'text-right' },
      cell: ({ row }) => {
        const hours = Number(row.original.hoursSpent || 0);
        return <span className="font-mono text-xs text-secondary">{hours.toFixed(1)} hrs</span>;
      },
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      meta: {
        filterOptions: [
          { label: 'Open', value: SupportTicketStatus.OPEN },
          { label: 'In Progress', value: SupportTicketStatus.IN_PROGRESS },
          { label: 'On Hold', value: SupportTicketStatus.ON_HOLD },
          { label: 'Closed', value: SupportTicketStatus.CLOSED },
          { label: 'Cancelled', value: SupportTicketStatus.CANCELLED },
        ],
      },
      cell: ({ row }) => (
        <StatusBadge status={row.original.status || SupportTicketStatus.OPEN} />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      meta: { className: 'text-right w-32' },
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1.5 items-center">
          <button
            type="button"
            onClick={() => navigate(`/support/${row.original.id}/timeline`)}
            className="p-1.5 bg-surface border border-outline-variant hover:border-primary/40 hover:bg-surface-container-low rounded-lg text-primary transition-all shadow-2xs cursor-pointer"
            title="Manage Members"
          >
            <Users className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/support/${row.original.id}`)}
            className="p-1.5 bg-surface border border-outline-variant hover:border-primary/40 hover:bg-surface-container-low rounded-lg text-secondary hover:text-primary transition-all shadow-2xs cursor-pointer"
            title="Edit Ticket"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              setDeletingTicket({ id: row.original.id, code: row.original.ticketCode })
            }
            className="p-1.5 bg-surface border border-outline-variant hover:border-error/40 hover:bg-error/5 rounded-lg text-error transition-all shadow-2xs cursor-pointer"
            title="Delete Ticket"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5 w-full pb-12">
      <PageHeader
        title="Support Tickets"
        description="Manage client issues across WFC, Moana, and HUM categories, track hours, and export Excel reports."
        icon={TicketCheck}
      />

      {/* Quick Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setQuickFilter('supportCategory', undefined)}
          className={cn(
            'px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer',
            !activeCategoryFilter
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-surface border-outline-variant text-secondary hover:text-on-background'
          )}
        >
          Semua Kategori
        </button>
        {SUPPORT_CATEGORY_OPTIONS.map((cat) => {
          const isActive = activeCategoryFilter === cat.value;
          return (
            <button
              key={cat.value}
              type="button"
              onClick={() =>
                setQuickFilter('supportCategory', isActive ? undefined : cat.value)
              }
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer',
                isActive
                  ? cat.badgeClass
                  : 'bg-surface border-outline-variant text-secondary hover:text-on-background'
              )}
            >
              {cat.shortLabel}
            </button>
          );
        })}

        <span className="h-5 w-px bg-outline-variant mx-1 hidden sm:inline-block" />

        <button
          type="button"
          onClick={() =>
            setQuickFilter('poId', isEmptyPoFilterActive ? undefined : 'null')
          }
          className={cn(
            'px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer',
            isEmptyPoFilterActive
              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40'
              : 'bg-surface border-outline-variant text-secondary hover:text-on-background'
          )}
        >
          PO Kosong
        </button>

        <span className="h-5 w-px bg-outline-variant mx-1 hidden sm:inline-block" />

        {/* Date Range Quick Bar */}
        <div className="flex flex-wrap items-center gap-1.5 bg-surface border border-outline-variant rounded-xl px-2.5 py-1">
          <label htmlFor="support-filter-date-from" className="text-[11px] font-bold text-secondary">
            Tanggal:
          </label>
          <input
            id="support-filter-date-from"
            type="date"
            value={dateRangeFilter.from || ''}
            onChange={(e) => handleDateRangeChange('from', e.target.value)}
            aria-label="Filter tanggal mulai"
            className="text-xs bg-transparent text-on-background font-medium focus:outline-none cursor-pointer"
          />
          <span className="text-xs text-secondary">-</span>
          <input
            id="support-filter-date-to"
            type="date"
            value={dateRangeFilter.to || ''}
            min={dateRangeFilter.from || undefined}
            onChange={(e) => handleDateRangeChange('to', e.target.value)}
            aria-label="Filter tanggal selesai"
            className="text-xs bg-transparent text-on-background font-medium focus:outline-none cursor-pointer"
          />
          {(dateRangeFilter.from || dateRangeFilter.to) && (
            <button
              type="button"
              onClick={() => setQuickFilter('startDate', undefined)}
              title="Hapus filter tanggal"
              aria-label="Hapus filter tanggal"
              className="p-0.5 rounded text-secondary hover:text-error transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {exportNotice && (
        <div
          role={exportNotice.type === 'error' ? 'alert' : 'status'}
          className={cn(
            'flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs font-semibold',
            exportNotice.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
              : 'bg-error-container border-error/25 text-error'
          )}
        >
          <span>{exportNotice.message}</span>
          <button
            type="button"
            onClick={() => setExportNotice(null)}
            className="underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      <DataTable
        data={tickets}
        columns={columns}
        isLoading={isLoading}
        searchPlaceholder="Search support tickets..."
        onAdd={() => navigate('/support/new')}
        addLabel="New Ticket"
        totalItems={totalItems}
        currentPage={currentPage}
        onPageChange={(page) => {
          setRowSelection({});
          setCurrentPage(page);
        }}
        onSearchChange={(term) => {
          setRowSelection({});
          setSearch(term);
        }}
        onSortChange={handleSortChange}
        columnFilters={columnFilters}
        onFilterChange={(nextFilters) => {
          setRowSelection({});
          handleFilterChange(nextFilters);
        }}
        rowSelection={rowSelection}
        onRowSelectionChange={setRowSelection}
        showSelection
        onRefresh={refetch}
        hideExport
        toolbarActions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={totalItems === 0}
              onClick={() => setIsBulkUpdateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 rounded-lg hover:bg-amber-500/15 transition-all text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
              title="Bulk update PO dan Status tiket"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {selectedTicketIds.length > 0
                  ? `Bulk Update (${selectedTicketIds.length})`
                  : 'Bulk Update'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-primary/30 bg-primary/10 text-primary rounded-lg hover:bg-primary/15 transition-all text-xs font-bold shadow-sm cursor-pointer"
              title="Import Excel per kategori"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Excel</span>
            </button>
            <ExportExcelMenu
              isExporting={isExporting}
              onExport={(mode) => {
                void handleExportExcel(mode);
              }}
            />
          </div>
        }
        emptyTitle="No Support Tickets Found"
        emptyDescription="Try adjusting your search keywords or column filters."
      />

      <BulkUpdateSupportModal
        key={`bulk-${isBulkUpdateOpen ? 'open' : 'closed'}-${selectedTicketIds.length}`}
        isOpen={isBulkUpdateOpen}
        onClose={() => setIsBulkUpdateOpen(false)}
        selectedIds={selectedTicketIds}
        totalFilteredCount={totalItems}
        filterQuery={{ sort, search, filter: filterString }}
        purchaseOrders={purchaseOrders.map((po) => ({
          id: po.id,
          poNumber: po.poNumber,
          poName: po.poName,
        }))}
        onSuccess={(message) => {
          setRowSelection({});
          setExportNotice({ type: 'success', message });
          void refetch();
        }}
      />

      <ImportSupportTicketsModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        defaultCategory={
          activeCategoryFilter === 'WFC' || activeCategoryFilter === 'MOANA' || activeCategoryFilter === 'HUM'
            ? (activeCategoryFilter as ImportableSupportCategory)
            : 'WFC'
        }
        existingTickets={tickets}
        referenceData={{
          apps: masterApps.map((app) => ({ id: app.id, name: app.name })),
          pos: purchaseOrders.map((po) => ({
            id: po.id,
            poNumber: po.poNumber,
            poName: po.poName,
          })),
          members: memberOptions,
        }}
        onSuccess={(summary) => {
          setExportNotice({ type: 'success', message: summary });
          void refetch();
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingTicket)}
        onClose={() => setDeletingTicket(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Support Ticket?"
        message={`Are you sure you want to delete ticket "${deletingTicket?.code || ''}"? All logged hours and history for this ticket will be removed.`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
