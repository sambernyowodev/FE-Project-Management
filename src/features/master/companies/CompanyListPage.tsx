import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit, Trash2, Building2 } from 'lucide-react';
import { useGetCompanies, useDeleteCompany } from '@/modules/master/companies/hooks/useCompanies';
import DataTable, { type ColumnDef } from '@/shared/components/DataTable';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { PageHeader } from '@/shared/components/common/PageHeader';
import type { Company } from '@/modules/master/companies/types';

export function CompanyListPage() {
  const navigate = useNavigate();
  const { data: companies = [], isLoading, refetch } = useGetCompanies();
  const deleteMutation = useDeleteCompany();
  const [deletingCompany, setDeletingCompany] = useState<{ id: string; name: string } | null>(null);

  const handleConfirmDelete = () => {
    if (!deletingCompany) return;
    deleteMutation.mutate(deletingCompany.id, {
      onSuccess: () => {
        setDeletingCompany(null);
        refetch();
      },
      onError: () => {
        setDeletingCompany(null);
      }
    });
  };

  const columns: ColumnDef<Company, any>[] = [
    {
      id: 'code',
      header: 'Company Code',
      accessorKey: 'code',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-primary font-bold bg-primary-container/20 px-2 py-1 rounded">
          {row.original.code}
        </span>
      ),
    },
    {
      id: 'name',
      header: 'Company Name',
      accessorKey: 'name',
      cell: ({ row }) => (
        <div className="flex items-center gap-2 font-semibold text-on-background">
          <Building2 className="w-4 h-4 text-primary" />
          <span>{row.original.name}</span>
        </div>
      ),
    },
    {
      id: 'address',
      header: 'Address',
      accessorKey: 'address',
      cell: ({ row }) => (
        <span className="text-secondary text-sm line-clamp-1">{row.original.address || '-'}</span>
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
            onClick={() => navigate(`/master/companies/${row.original.id}`)}
            className="p-1.5 bg-surface border border-outline-variant hover:border-primary/40 hover:bg-surface-container-low rounded-lg text-primary transition-all shadow-2xs cursor-pointer"
            title="Edit Company"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeletingCompany({ id: row.original.id, name: row.original.name })}
            className="p-1.5 bg-surface border border-outline-variant hover:border-error/40 hover:bg-error/5 rounded-lg text-error transition-all shadow-2xs cursor-pointer"
            title="Delete Company"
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
        title="Companies"
        description="Manage client and customer company master data."
        icon={Building2}
      />

      <DataTable
        data={companies}
        columns={columns}
        isLoading={isLoading}
        searchPlaceholder="Search company by code, name, or address..."
        onAdd={() => navigate('/master/companies/new')}
        addLabel="Add Company"
        onRefresh={refetch}
        exportFilename="companies-list"
        emptyTitle="No Companies Found"
        emptyDescription="Try adjusting your search keywords or add a new company."
      />

      <ConfirmDialog
        isOpen={Boolean(deletingCompany)}
        onClose={() => setDeletingCompany(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Company?"
        message={`Are you sure you want to delete company "${deletingCompany?.name || ''}"?`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
