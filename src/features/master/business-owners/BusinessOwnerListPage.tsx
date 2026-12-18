import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit, Trash2, UserCheck, Mail, Phone } from 'lucide-react';
import { useGetBusinessOwners, useDeleteBusinessOwner } from '@/modules/master/business-owners/hooks/useBusinessOwners';
import DataTable, { type ColumnDef } from '@/shared/components/DataTable';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { PageHeader } from '@/shared/components/common/PageHeader';
import type { BusinessOwner } from '@/modules/master/business-owners/types';

export function BusinessOwnerListPage() {
  const navigate = useNavigate();
  const { data: businessOwners = [], isLoading, refetch } = useGetBusinessOwners();
  const deleteMutation = useDeleteBusinessOwner();
  const [deletingOwner, setDeletingOwner] = useState<{ id: string; name: string } | null>(null);

  const handleConfirmDelete = () => {
    if (!deletingOwner) return;
    deleteMutation.mutate(deletingOwner.id, {
      onSuccess: () => {
        setDeletingOwner(null);
        refetch();
      },
      onError: () => {
        setDeletingOwner(null);
      }
    });
  };

  const columns: ColumnDef<BusinessOwner, any>[] = [
    {
      id: 'company',
      header: 'Company',
      accessorKey: 'department.company.name',
      cell: ({ row }) => (
        <span className="font-semibold text-primary">
          {row.original.department?.company?.name || '-'}
        </span>
      ),
    },
    {
      id: 'department',
      header: 'Department',
      accessorKey: 'department.name',
      cell: ({ row }) => (
        <span className="text-on-background font-medium">
          {row.original.department?.name || '-'}
        </span>
      ),
    },
    {
      id: 'name',
      header: 'Nama Business Owner',
      accessorKey: 'name',
      cell: ({ row }) => (
        <div className="flex flex-col">
          <div className="flex items-center gap-2 font-semibold text-on-background">
            <UserCheck className="w-4 h-4 text-primary" />
            <span>{row.original.name}</span>
          </div>
          {row.original.title && (
            <span className="text-xs text-secondary pl-6">{row.original.title}</span>
          )}
        </div>
      ),
    },
    {
      id: 'contact',
      header: 'Kontak',
      cell: ({ row }) => (
        <div className="flex flex-col text-xs text-secondary gap-0.5">
          {row.original.email && (
            <div className="flex items-center gap-1">
              <Mail className="w-3 h-3 text-secondary/70" />
              <span>{row.original.email}</span>
            </div>
          )}
          {row.original.phone && (
            <div className="flex items-center gap-1">
              <Phone className="w-3 h-3 text-secondary/70" />
              <span>{row.original.phone}</span>
            </div>
          )}
          {!row.original.email && !row.original.phone && <span>-</span>}
        </div>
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
            onClick={() => navigate(`/master/business-owners/${row.original.id}`)}
            className="p-1.5 bg-surface border border-outline-variant hover:border-primary/40 hover:bg-surface-container-low rounded-lg text-primary transition-all shadow-2xs cursor-pointer"
            title="Edit Business Owner"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeletingOwner({ id: row.original.id, name: row.original.name })}
            className="p-1.5 bg-surface border border-outline-variant hover:border-error/40 hover:bg-error/5 rounded-lg text-error transition-all shadow-2xs cursor-pointer"
            title="Delete Business Owner"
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
        title="Business Owners"
        description="Manage client PICs and business owners per department."
        icon={UserCheck}
      />

      <DataTable
        data={businessOwners}
        columns={columns}
        isLoading={isLoading}
        searchPlaceholder="Search business owner by name, title, department, or company..."
        onAdd={() => navigate('/master/business-owners/new')}
        addLabel="Add Business Owner"
        onRefresh={refetch}
        exportFilename="business-owners-list"
        emptyTitle="No Business Owners Found"
        emptyDescription="Try adjusting your search keywords or add a new business owner."
      />

      <ConfirmDialog
        isOpen={Boolean(deletingOwner)}
        onClose={() => setDeletingOwner(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Business Owner?"
        message={`Are you sure you want to delete business owner "${deletingOwner?.name || ''}"?`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
