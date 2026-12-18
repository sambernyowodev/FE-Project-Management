import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit, Trash2, Users } from 'lucide-react';
import { useGetUsers } from '@/modules/master/users/hooks/useUsers';
import DataTable, { type ColumnDef } from '@/shared/components/DataTable';
import type { User } from '@/modules/master/users/types';
import type { SortingState, ColumnFiltersState } from '@tanstack/react-table';
import { MemberDeleteRelationsModal } from './components/MemberDeleteRelationsModal';
import { PageHeader } from '@/shared/components/common/PageHeader';

export function MemberListPage() {
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<string | undefined>(undefined);
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [deletingUser, setDeletingUser] = useState<{ id: string; fullName: string; employeeId?: string | null; email?: string | null } | null>(null);

  const filterString = Object.keys(filters).length > 0 ? JSON.stringify(filters) : undefined;

  const { data, isLoading, refetch } = useGetUsers({
    page: currentPage,
    perPage: 10,
    sort,
    search,
    filter: filterString,
  });

  const users = data?.data || [];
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

  const columns: ColumnDef<User, any>[] = [
    {
      id: 'employeeId',
      header: 'Employee ID',
      accessorKey: 'employeeId',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-secondary">{row.original.employeeId || '-'}</span>
      ),
    },
    {
      id: 'fullName',
      header: 'Full Name',
      accessorKey: 'fullName',
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center shrink-0">
            <span className="text-xs font-bold text-on-primary-container">
              {(row.original.fullName || '?').charAt(0).toUpperCase()}
            </span>
          </div>
          <span className="font-semibold text-on-background">{row.original.fullName}</span>
        </div>
      ),
    },
    {
      id: 'email',
      header: 'Email',
      accessorKey: 'email',
      cell: ({ row }) => (
        <span className="text-secondary text-sm">{row.original.email}</span>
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
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${row.original.isActive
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
        <div className="flex justify-end gap-1 items-center">
          <button
            onClick={() => navigate(`/master/members/${row.original.id}`)}
            className="p-1.5 hover:bg-surface-container-high rounded-lg text-primary transition-all cursor-pointer"
            title="Edit Member"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => setDeletingUser({
              id: row.original.id,
              fullName: row.original.fullName,
              employeeId: row.original.employeeId,
              email: row.original.email
            })}
            className="p-1.5 bg-surface border border-outline-variant hover:border-error/40 hover:bg-error/5 rounded-lg text-error transition-all shadow-2xs cursor-pointer"
            title="Delete Member"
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
        title="Members"
        description="Manage master data for project team members and resources."
        icon={Users}
      />

      <DataTable
        data={users}
        columns={columns}
        isLoading={isLoading}
        searchPlaceholder="Search members by name, email, or employee ID..."
        onAdd={() => navigate('/master/members/new')}
        addLabel="New Member"
        totalItems={totalItems}
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        onSearchChange={setSearch}
        onSortChange={handleSortChange}
        onFilterChange={handleFilterChange}
        onRefresh={refetch}
        exportFilename="members-list"
        emptyTitle="No Members Found"
        emptyDescription="Try adjusting your search keywords or add a new member."
      />

      {/* Member Delete Relations & Cascade Modal */}
      <MemberDeleteRelationsModal
        isOpen={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        member={deletingUser}
        onSuccessDelete={() => {
          setDeletingUser(null);
          refetch();
        }}
      />
    </div>
  );
}
