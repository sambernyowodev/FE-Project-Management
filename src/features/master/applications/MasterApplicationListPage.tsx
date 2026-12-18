import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit, Trash2, AppWindow } from 'lucide-react';
import { useGetMasterApplications, useDeleteMasterApplication } from '@/modules/master/applications/hooks/useMasterApplications';
import DataTable, { type ColumnDef } from '@/shared/components/DataTable';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { PageHeader } from '@/shared/components/common/PageHeader';
import type { MasterApplication } from '@/modules/master/applications/types';
import type { SortingState, ColumnFiltersState } from '@tanstack/react-table';

export function MasterApplicationListPage() {
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<string | undefined>(undefined);
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [deletingApp, setDeletingApp] = useState<{ id: string; name: string } | null>(null);

  const filterString = Object.keys(filters).length > 0 ? JSON.stringify(filters) : undefined;

  const { data, isLoading, refetch } = useGetMasterApplications({
    page: currentPage,
    perPage: 10,
    sort,
    search,
    filter: filterString,
  });

  const deleteMutation = useDeleteMasterApplication();

  const applications = data?.data || [];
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
    if (!deletingApp) return;
    deleteMutation.mutate(deletingApp.id, {
      onSuccess: () => {
        setDeletingApp(null);
        refetch();
      },
      onError: (err: any) => {
        alert(err?.message || 'Gagal menghapus master aplikasi. Pastikan aplikasi ini tidak digunakan di project yang aktif.');
        setDeletingApp(null);
      }
    });
  };

  const columns: ColumnDef<MasterApplication, any>[] = [
    {
      id: 'name',
      header: 'Nama Aplikasi',
      accessorKey: 'name',
      cell: ({ row }) => (
        <span className="font-semibold text-on-background">{row.original.name}</span>
      ),
    },
    {
      id: 'platform',
      header: 'Platform',
      accessorKey: 'platform',
      cell: ({ row }) => (
        <span className="text-secondary text-sm">{row.original.platform || '-'}</span>
      ),
    },
    {
      id: 'description',
      header: 'Deskripsi',
      accessorKey: 'description',
      cell: ({ row }) => (
        <span className="text-secondary text-sm line-clamp-1">{row.original.description || '-'}</span>
      ),
    },
    {
      id: 'isActive',
      header: 'Status',
      accessorKey: 'isActive',
      meta: {
        filterOptions: [
          { label: 'Active', value: 'true' },
          { label: 'Inactive', value: 'false' },
        ],
      },
      cell: ({ row }) => (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
            row.original.isActive
              ? 'bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/20'
              : 'bg-slate-500/10 text-slate-500 ring-1 ring-slate-500/20'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${row.original.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
          {row.original.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      meta: { className: 'text-right w-24' },
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1.5 items-center">
          <button
            type="button"
            onClick={() => navigate(`/master/applications/${row.original.id}`)}
            className="p-1.5 bg-surface border border-outline-variant hover:border-primary/40 hover:bg-surface-container-low rounded-lg text-primary transition-all shadow-2xs cursor-pointer"
            title="Edit Application"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeletingApp({ id: row.original.id, name: row.original.name })}
            className="p-1.5 bg-surface border border-outline-variant hover:border-error/40 hover:bg-error/5 rounded-lg text-error transition-all shadow-2xs cursor-pointer"
            title="Delete Application"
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
        title="Applications"
        description="Manage software applications and platform master catalog."
        icon={AppWindow}
      />

      <DataTable
        data={applications}
        columns={columns}
        isLoading={isLoading}
        searchPlaceholder="Search applications by name or platform..."
        onAdd={() => navigate('/master/applications/new')}
        addLabel="Add Application"
        totalItems={totalItems}
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        onSearchChange={setSearch}
        onSortChange={handleSortChange}
        onFilterChange={handleFilterChange}
        onRefresh={refetch}
        exportFilename="master-applications-list"
        emptyTitle="No Applications Found"
        emptyDescription="Try adjusting your search keywords or add a new application."
      />

      <ConfirmDialog
        isOpen={Boolean(deletingApp)}
        title="Delete Application?"
        message={`Are you sure you want to delete application "${deletingApp?.name || ''}"? This action cannot be undone.`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingApp(null)}
      />
    </div>
  );
}
