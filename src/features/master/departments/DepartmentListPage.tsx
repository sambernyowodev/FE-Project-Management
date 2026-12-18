import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit, Trash2, Network } from 'lucide-react';
import { useGetDepartments, useDeleteDepartment } from '@/modules/master/departments/hooks/useDepartments';
import DataTable, { type ColumnDef } from '@/shared/components/DataTable';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { PageHeader } from '@/shared/components/common/PageHeader';
import type { Department } from '@/modules/master/departments/types';

export function DepartmentListPage() {
  const navigate = useNavigate();
  const { data: departments = [], isLoading, refetch } = useGetDepartments();
  const deleteMutation = useDeleteDepartment();
  const [deletingDept, setDeletingDept] = useState<{ id: string; name: string } | null>(null);

  const handleConfirmDelete = () => {
    if (!deletingDept) return;
    deleteMutation.mutate(deletingDept.id, {
      onSuccess: () => {
        setDeletingDept(null);
        refetch();
      },
      onError: () => {
        setDeletingDept(null);
      }
    });
  };

  const columns: ColumnDef<Department, any>[] = [
    {
      id: 'company',
      header: 'Company',
      accessorKey: 'company.name',
      cell: ({ row }) => (
        <span className="font-semibold text-primary">
          {row.original.company?.name || '-'}
        </span>
      ),
    },
    {
      id: 'name',
      header: 'Department Name',
      accessorKey: 'name',
      cell: ({ row }) => (
        <div className="flex items-center gap-2 font-semibold text-on-background">
          <Network className="w-4 h-4 text-primary" />
          <span>{row.original.name}</span>
        </div>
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
        <div className="flex justify-end gap-1 items-center">
          <button
            onClick={() => navigate(`/master/departments/${row.original.id}`)}
            className="p-1.5 hover:bg-surface-container-high rounded-lg text-primary transition-all cursor-pointer"
            title="Edit Department"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => setDeletingDept({ id: row.original.id, name: row.original.name })}
            className="p-1.5 hover:bg-surface-container-high rounded-lg text-error hover:bg-error/5 transition-all cursor-pointer"
            title="Delete Department"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6 w-full pb-12">
      <PageHeader
        title="Departments"
        description="Manage departments and divisions under each company."
        icon={Network}
      />

      <DataTable
        data={departments}
        columns={columns}
        isLoading={isLoading}
        searchPlaceholder="Search department by name, company, or description..."
        onAdd={() => navigate('/master/departments/new')}
        addLabel="Add Department"
        onRefresh={refetch}
        exportFilename="departments-list"
        emptyTitle="No Departments Found"
        emptyDescription="Try adjusting your search keywords or add a new department."
      />

      <ConfirmDialog
        isOpen={Boolean(deletingDept)}
        onClose={() => setDeletingDept(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Department?"
        message={`Are you sure you want to delete department "${deletingDept?.name || ''}"?`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
