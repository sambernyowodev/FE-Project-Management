import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit, Trash2, Users, TicketCheck } from 'lucide-react';
import {
  useGetSupportTickets,
  useDeleteSupportTicket
} from '@/modules/support/hooks/useSupportTickets';
import { useGetPurchaseOrders } from '@/modules/purchase-orders/hooks/usePurchaseOrders';
import { useGetMasterProjects } from '@/modules/master/projects/hooks/useMasterProjects';
import { StatusBadge } from '@/shared/components/common/StatusBadge';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { PageHeader } from '@/shared/components/common/PageHeader';
import DataTable, { type ColumnDef } from '@/shared/components/DataTable';
import type { SupportTicket } from '@/modules/support/types';
import type { SortingState, ColumnFiltersState } from '@tanstack/react-table';
import { SupportTicketStatus } from '@/shared/constants/enums';
import { formatDate } from '@/shared/lib/formatter';

export function SupportListPage() {
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<string | undefined>(undefined);
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [deletingTicket, setDeletingTicket] = useState<{ id: string; code: string } | null>(null);

  const filterString = Object.keys(filters).length > 0 ? JSON.stringify(filters) : undefined;

  const { data, isLoading, refetch } = useGetSupportTickets({
    page: currentPage,
    perPage: 10,
    sort,
    search,
    filter: filterString,
  });

  const { data: poData } = useGetPurchaseOrders({ perPage: 100 });
  const purchaseOrders = poData?.data || [];

  const { data: masterAppsData } = useGetMasterProjects({ perPage: 1000 });
  const masterApps = masterAppsData?.data || [];

  const poFilterOptions = purchaseOrders.map(po => ({
    label: po.poNumber || '-',
    value: po.id,
  }));

  const appFilterOptions = [
    { label: 'All Applications', value: '' },
    { label: 'No Application', value: 'null' },
    ...masterApps.map(app => ({
      label: app.name,
      value: app.id,
    })),
  ];

  const deleteMutation = useDeleteSupportTicket();

  const tickets = data?.data || [];
  const totalItems = data?.meta?.total || 0;

  const handleSortChange = (sortingState: SortingState) => {
    if (sortingState.length > 0) {
      const { id, desc } = sortingState[0];
      setSort(desc ? `-${id}` : id);
    } else {
      setSort(undefined);
    }
  };

  const handleFilterChange = (filterState: ColumnFiltersState) => {
    const nextFilters: Record<string, any> = {};
    filterState.forEach(f => {
      nextFilters[f.id] = f.value;
    });
    setFilters(nextFilters);
  };

  const handleConfirmDelete = () => {
    if (!deletingTicket) return;
    deleteMutation.mutate(deletingTicket.id, {
      onSuccess: () => {
        setDeletingTicket(null);
        refetch();
      },
      onError: () => {
        setDeletingTicket(null);
      }
    });
  };

  const columns: ColumnDef<SupportTicket, any>[] = [
    {
      id: 'ticketCode',
      header: 'Ticket Code',
      accessorKey: 'ticketCode',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-secondary">{row.original.ticketCode}</span>
      ),
    },
    {
      id: 'applicationId',
      header: 'Master Aplikasi',
      accessorKey: 'projectName',
      meta: {
        filterOptions: appFilterOptions,
      },
      cell: ({ row }) => (
        row.original.application?.name || row.original.projectName ? (
          <span className="font-semibold text-on-background">{row.original.application?.name || row.original.projectName}</span>
        ) : (
          <span className="text-xs italic text-secondary bg-surface-container-low px-2 py-0.5 rounded">Tanpa Aplikasi</span>
        )
      ),
    },
    {
      id: 'poId',
      header: 'PO Number',
      accessorKey: 'poNumber',
      meta: {
        filterOptions: poFilterOptions,
      },
      cell: ({ row }) => (
        <span className="font-semibold text-secondary">{row.original.poNumber || '-'}</span>
      ),
    },
    {
      id: 'startDate',
      header: 'Date',
      accessorKey: 'startDate',
      meta: {
        filterType: 'date',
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
        return (
          <span className="font-mono text-xs text-secondary">{hours.toFixed(1)} hrs</span>
        );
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
          { label: 'Dev Done', value: SupportTicketStatus.DEV_DONE },
          { label: 'SIT Done', value: SupportTicketStatus.SIT_DONE },
          { label: 'UAT Done', value: SupportTicketStatus.UAT_DONE },
          { label: 'Done', value: SupportTicketStatus.DONE },
          { label: 'On Hold', value: SupportTicketStatus.ON_HOLD },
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
            onClick={() => setDeletingTicket({ id: row.original.id, code: row.original.ticketCode })}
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
    <div className="flex flex-col gap-6 w-full pb-12">
      <PageHeader
        title="Support Tickets"
        description="Manage client issues, assignees, and track support hours."
        icon={TicketCheck}
      />

      <DataTable
        data={tickets}
        columns={columns}
        isLoading={isLoading}
        searchPlaceholder="Search support tickets..."
        onAdd={() => navigate('/support/new')}
        addLabel="New Ticket"
        totalItems={totalItems}
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        onSearchChange={setSearch}
        onSortChange={handleSortChange}
        onFilterChange={handleFilterChange}
        onRefresh={refetch}
        exportFilename="support-tickets-list"
        emptyTitle="No Support Tickets Found"
        emptyDescription="Try adjusting your search keywords or column filters."
      />

      {/* Confirm Dialog for Delete Ticket */}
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
