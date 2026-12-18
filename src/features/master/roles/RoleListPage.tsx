import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit, Trash2, Shield } from 'lucide-react';
import { useGetRoles, useDeleteRole } from '@/modules/master/roles/hooks/useRoles';
import DataTable, { type ColumnDef } from '@/shared/components/DataTable';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { PageHeader } from '@/shared/components/common/PageHeader';
import type { Role } from '@/modules/master/roles/types';

export function RoleListPage() {
  const navigate = useNavigate();
  const { data: rolesRes, isLoading, refetch } = useGetRoles();
  const deleteMutation = useDeleteRole();
  const [deletingRole, setDeletingRole] = useState<{ id: string; name: string } | null>(null);

  // Roles endpoint /roles does not have server-side pagination, sorting, or search.
  // Passing only raw data to DataTable allows it to handle search/sort/filter/paging client-side.
  const rawRoles = rolesRes || [];

  const handleConfirmDelete = () => {
    if (!deletingRole) return;
    deleteMutation.mutate(deletingRole.id, {
      onSuccess: () => {
        setDeletingRole(null);
        refetch();
      },
      onError: () => {
        setDeletingRole(null);
      }
    });
  };

  const columns: ColumnDef<Role, any>[] = [
    {
      id: 'code',
      header: 'Role Code',
      accessorKey: 'code',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-primary font-bold bg-primary-container/20 px-2 py-1 rounded">
          {row.original.code}
        </span>
      ),
    },
    {
      id: 'name',
      header: 'Role Name',
      accessorKey: 'name',
      cell: ({ row }) => (
        <span className="font-semibold text-on-background">{row.original.name}</span>
      ),
    },
    {
      id: 'description',
      header: 'Description',
      accessorKey: 'description',
      cell: ({ row }) => (
        <span className="text-secondary text-sm line-clamp-1">{row.original.description || '-'}</span>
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
            onClick={() => navigate(`/master/roles/${row.original.id}`)}
            className="p-1.5 bg-surface border border-outline-variant hover:border-primary/40 hover:bg-surface-container-low rounded-lg text-primary transition-all shadow-2xs cursor-pointer"
            title="Edit Role"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeletingRole({ id: row.original.id, name: row.original.name })}
            className="p-1.5 bg-surface border border-outline-variant hover:border-error/40 hover:bg-error/5 rounded-lg text-error transition-all shadow-2xs cursor-pointer"
            title="Delete Role"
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
        title="Roles"
        description="Configure job roles, titles, and team designations."
        icon={Shield}
      />

      <DataTable
        data={rawRoles}
        columns={columns}
        isLoading={isLoading}
        searchPlaceholder="Search roles by name, code, or description..."
        onAdd={() => navigate('/master/roles/new')}
        addLabel="New Role"
        onRefresh={refetch}
        exportFilename="roles-list"
        emptyTitle="No Roles Found"
        emptyDescription="Try adjusting your search keywords or add a new role."
      />

      <ConfirmDialog
        isOpen={Boolean(deletingRole)}
        onClose={() => setDeletingRole(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Role?"
        message={`Are you sure you want to delete role "${deletingRole?.name || ''}"?`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
