import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Edit, Trash2, Receipt } from 'lucide-react';
import { useGetPurchaseOrders, useDeletePurchaseOrder } from '@/modules/purchase-orders/hooks/usePurchaseOrders';
import { useGetCompanies } from '@/modules/master/companies/hooks/useCompanies';
import { useGetDepartments } from '@/modules/master/departments/hooks/useDepartments';
import DataTable, { type ColumnDef } from '@/shared/components/DataTable';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { PageHeader } from '@/shared/components/common/PageHeader';
import type { PurchaseOrder } from '@/modules/purchase-orders/types';
import type { SortingState, ColumnFiltersState } from '@tanstack/react-table';

export function POListPage() {
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<string | undefined>(undefined);
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [deletingPo, setDeletingPo] = useState<{ id: string; name: string } | null>(null);

  const deleteMutation = useDeletePurchaseOrder();
  const { data: companies = [] } = useGetCompanies();
  const { data: departments = [] } = useGetDepartments();

  const companyFilterOptions = companies.map(c => ({ label: c.name, value: c.id }));
  const departmentFilterOptions = departments.map(d => ({ label: d.name, value: d.id }));

  const filterString = Object.keys(filters).length > 0 ? JSON.stringify(filters) : undefined;

  const { data, isLoading, refetch } = useGetPurchaseOrders({
    page: currentPage,
    perPage: 10,
    sort,
    search,
    filter: filterString,
  });

  const pos = data?.data || [];
  const totalItems = data?.meta?.total || 0;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);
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
    const nextFilters: Record<string, any> = {};
    filterState.forEach(f => {
      nextFilters[f.id] = f.value;
    });
    setFilters(nextFilters);
  };

  const handleConfirmDelete = async () => {
    if (!deletingPo) return;
    try {
      await deleteMutation.mutateAsync(deletingPo.id);
      setDeletingPo(null);
      refetch();
    } catch {
      setDeletingPo(null);
    }
  };

  const columns: ColumnDef<PurchaseOrder, any>[] = [
    {
      id: 'poNumber',
      header: 'PO Number',
      accessorKey: 'poNumber',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-secondary">{row.original.poNumber}</span>
      ),
    },
    {
      id: 'poName',
      header: 'Name',
      accessorKey: 'poName',
      cell: ({ row }) => (
        <span className="font-bold text-on-background">{row.original.poName}</span>
      ),
    },
    {
      id: 'companyId',
      header: 'Company',
      accessorKey: 'companyId',
      meta: {
        filterOptions: companyFilterOptions,
      },
      cell: ({ row }) => (
        <span className="font-medium text-on-background">{row.original.company?.name || row.original.customer || '-'}</span>
      ),
    },
    {
      id: 'departmentId',
      header: 'Department',
      accessorKey: 'departmentId',
      meta: {
        filterOptions: departmentFilterOptions,
      },
      cell: ({ row }) => (
        <span className="font-medium text-secondary">{row.original.department?.name || '-'}</span>
      ),
    },
    {
      id: 'totalMandays',
      header: 'Total Mandays',
      accessorKey: 'totalMandays',
      meta: { filterType: 'number' },
      cell: ({ row }) => (
        <span className="font-medium text-on-background">{row.original.totalMandays || 0} md</span>
      ),
    },
    {
      id: 'usedMandays',
      header: 'Used Mandays',
      accessorKey: 'usedMandays',
      meta: { filterType: 'number' },
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-bold text-primary">{row.original.usedMandays || 0} md</span>
          {(row.original.usedSupportMandays || 0) > 0 && (
            <span className="text-[10px] text-secondary">
              Prj: {row.original.usedProjectMandays || 0} • Sup: {row.original.usedSupportMandays || 0}
            </span>
          )}
        </div>
      ),
    },
    {
      id: 'remainingUsedMandays',
      header: 'Remaining (Owed)',
      accessorKey: 'remainingUsedMandays',
      meta: { filterType: 'number' },
      cell: ({ row }) => {
        const val = row.original.remainingUsedMandays ?? 0;
        const color = val < 0
          ? 'text-error font-bold'
          : val > 0
            ? 'text-amber-600 dark:text-amber-400 font-bold'
            : 'text-emerald-600 dark:text-emerald-400 font-bold';
        return <span className={color}>{val} md</span>;
      },
    },
    {
      id: 'totalAmount',
      header: 'Total Value',
      accessorKey: 'totalAmount',
      meta: { className: 'text-right', filterType: 'number' },
      cell: ({ row }) => (
        <span className="font-semibold text-on-background">{formatCurrency(row.original.totalAmount || 0)}</span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      meta: { className: 'text-right w-28' },
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => navigate(`/purchase-orders/${row.original.id}`)}
            className="p-1.5 bg-surface border border-outline-variant hover:border-primary/40 hover:bg-surface-container-low text-primary transition-all cursor-pointer rounded-lg shadow-2xs"
            title="View Detail"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/purchase-orders/${row.original.id}/edit`)}
            className="p-1.5 bg-surface border border-outline-variant hover:border-primary/40 hover:bg-surface-container-low text-secondary hover:text-primary transition-all cursor-pointer rounded-lg shadow-2xs"
            title="Edit PO"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeletingPo({ id: row.original.id, name: row.original.poName })}
            className="p-1.5 bg-surface border border-outline-variant hover:border-error/40 hover:bg-error/5 text-error transition-all cursor-pointer rounded-lg shadow-2xs"
            title="Delete PO"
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
        title="Purchase Orders"
        description="Manage client POs, assign projects & support tickets, and track mandays balance."
        icon={Receipt}
      />

      <DataTable
        data={pos}
        columns={columns}
        isLoading={isLoading}
        searchPlaceholder="Search purchase orders..."
        totalItems={totalItems}
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        onSearchChange={setSearch}
        onSortChange={handleSortChange}
        onFilterChange={handleFilterChange}
        onRefresh={refetch}
        onAdd={() => navigate('/purchase-orders/new')}
        addLabel="Create PO"
        exportFilename="purchase-orders-list"
        emptyTitle="No Purchase Orders Found"
        emptyDescription="Try adjusting your search keywords or column filters."
      />

      {/* Confirm Dialog for Delete PO */}
      <ConfirmDialog
        isOpen={Boolean(deletingPo)}
        onClose={() => setDeletingPo(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Purchase Order?"
        message={`Are you sure you want to delete PO "${deletingPo?.name || ''}"? This action cannot be undone.`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
