import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit, Trash2, Calendar, FolderKanban } from 'lucide-react';
import { useGetProjects, useDeleteProject } from '@/modules/projects/hooks/useProjects';
import { useGetPurchaseOrders } from '@/modules/purchase-orders/hooks/usePurchaseOrders';
import { useGetCompanies } from '@/modules/master/companies/hooks/useCompanies';
import { useGetDepartments } from '@/modules/master/departments/hooks/useDepartments';
import { useGetBusinessOwners } from '@/modules/master/business-owners/hooks/useBusinessOwners';
import { useGetUsers } from '@/modules/master/users/hooks/useUsers';
import { useGetMasterApplications } from '@/modules/master/applications/hooks/useMasterApplications';
import DataTable, { type ColumnDef } from '@/shared/components/DataTable';
import { StatusBadge } from '@/shared/components/common/StatusBadge';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { PageHeader } from '@/shared/components/common/PageHeader';
import type { Project } from '@/modules/projects/types';
import type { SortingState, ColumnFiltersState } from '@tanstack/react-table';
import { ProjectStatus } from '@/shared/constants/enums';
import { formatDate } from '@/shared/lib/formatter';


export function ProjectListPage() {
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<string | undefined>(undefined);
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [deletingProject, setDeletingProject] = useState<{ id: string; code: string } | null>(null);

  // Active filter values from column filters
  const selectedCompany = (columnFilters.find(f => f.id === 'companyId')?.value as string) || '';
  const selectedDepartment = (columnFilters.find(f => f.id === 'departmentId')?.value as string) || '';

  // Master data queries
  const { data: companies = [] } = useGetCompanies();
  const { data: rawDepartments = [] } = useGetDepartments(selectedCompany || undefined);
  const { data: usersRes } = useGetUsers({ perPage: 100 });
  const users = useMemo(() => usersRes?.data ?? [], [usersRes?.data]);
  const { data: masterAppData } = useGetMasterApplications({ perPage: 1000, sort: 'name' });
  const masterApplications = useMemo(() => masterAppData?.data ?? [], [masterAppData?.data]);

  // Departments strictly based on selectedCompany
  const departments = selectedCompany
    ? rawDepartments.filter(d => !d.companyId || d.companyId === selectedCompany)
    : [];

  // Business owners: filtered if company/dept is selected, otherwise all available
  const { data: rawBusinessOwners = [] } = useGetBusinessOwners({
    companyId: selectedCompany || undefined,
    departmentId: selectedDepartment || undefined,
  });

  const businessOwners = (selectedCompany || selectedDepartment)
    ? rawBusinessOwners.filter(b => {
        const matchesDept = !selectedDepartment || b.departmentId === selectedDepartment;
        const matchesComp = !selectedCompany ||
          b.department?.companyId === selectedCompany ||
          b.department?.company?.id === selectedCompany ||
          departments.some(d => d.id === b.departmentId && (!d.companyId || d.companyId === selectedCompany));
        return matchesDept && matchesComp;
      })
    : rawBusinessOwners;

  const filterString = Object.keys(filters).length > 0 ? JSON.stringify(filters) : undefined;

  const { data, isLoading, refetch } = useGetProjects({
    page: currentPage,
    perPage: 10,
    sort,
    search,
    filter: filterString,
  });

  const { data: poData } = useGetPurchaseOrders({ perPage: 100 });
  const purchaseOrders = poData?.data || [];

  const deleteMutation = useDeleteProject();

  const poFilterOptions = purchaseOrders.map(po => ({
    label: po.poNumber || '-',
    value: po.id,
  }));

  const companyFilterOptions = companies.map(c => ({
    label: c.name,
    value: c.id,
  }));

  const departmentFilterOptions = departments.map(d => ({
    label: d.name,
    value: d.id,
  }));

  const businessOwnerFilterOptions = businessOwners.map(b => ({
    label: b.name + (b.title ? ` (${b.title})` : ''),
    value: b.id,
  }));

  const applicationFilterOptions = useMemo(() => {
    return [
      { label: 'No Application', value: 'null' },
      ...masterApplications.map(app => ({
        label: app.name,
        value: app.id,
      }))
    ];
  }, [masterApplications]);

  const projects = useMemo(() => data?.data ?? [], [data?.data]);
  const totalItems = data?.meta?.total || 0;

  const picInternalFilterOptions = useMemo(() => {
    const names = new Set<string>();
    users.forEach((u) => {
      if (u.fullName) names.add(u.fullName);
    });
    projects.forEach((p) => {
      if (p.picInternal && p.picInternal !== '-') names.add(p.picInternal);
    });
    return Array.from(names).sort().map(name => ({
      label: name,
      value: name,
    }));
  }, [users, projects]);

  const handleSortChange = (sortingState: SortingState) => {
    if (sortingState.length > 0) {
      const { id, desc } = sortingState[0];
      setSort(desc ? `-${id}` : id);
    } else {
      setSort(undefined);
    }
  };

  const handleFilterChange = (filterState: ColumnFiltersState) => {
    const prevCompany = (columnFilters.find(f => f.id === 'companyId')?.value as string) || '';
    const newCompany = (filterState.find(f => f.id === 'companyId')?.value as string) || '';

    const prevDept = (columnFilters.find(f => f.id === 'departmentId')?.value as string) || '';
    const newDept = (filterState.find(f => f.id === 'departmentId')?.value as string) || '';

    let cleanedFilters = [...filterState];

    // If company changed, reset department and pic client filters
    if (newCompany !== prevCompany) {
      cleanedFilters = cleanedFilters.filter(f => f.id !== 'departmentId' && f.id !== 'businessOwnerId');
    }

    // If department changed, reset pic client filter
    if (newDept !== prevDept) {
      cleanedFilters = cleanedFilters.filter(f => f.id !== 'businessOwnerId');
    }

    setColumnFilters(cleanedFilters);

    const nextFilters: Record<string, any> = {};
    cleanedFilters.forEach(f => {
      if (f.value !== undefined && f.value !== null && f.value !== '') {
        nextFilters[f.id] = f.value;
      }
    });
    setFilters(nextFilters);
  };

  const handleConfirmDelete = () => {
    if (!deletingProject) return;
    deleteMutation.mutate(deletingProject.id, {
      onSuccess: () => {
        setDeletingProject(null);
        refetch();
      },
      onError: () => {
        setDeletingProject(null);
      }
    });
  };

  const columns: ColumnDef<Project, any>[] = [
    {
      id: 'name',
      header: 'Project Name',
      accessorKey: 'name',
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold text-on-background">{row.original.name}</span>
          <span className="font-mono text-xs text-secondary">{row.original.projectCode}</span>
        </div>
      ),
    },
    {
      id: 'applicationId',
      header: 'Master Aplikasi',
      accessorKey: 'applicationId',
      meta: {
        filterOptions: applicationFilterOptions,
        filterPlaceholder: 'All Aplikasi',
      },
      cell: ({ row }) => (
        row.original.application?.name ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded bg-primary/10 text-primary font-medium text-xs">
            {row.original.application.name}
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-500/10 text-slate-500 font-medium text-xs">
            Tanpa Aplikasi
          </span>
        )
      ),
    },
    {
      id: 'companyId',
      header: 'Company',
      accessorKey: 'companyId',
      meta: {
        filterOptions: companyFilterOptions,
        filterPlaceholder: 'All Company',
      },
      cell: ({ row }) => (
        <span className="font-medium text-on-background">
          {row.original.company?.name || row.original.customer || '-'}
        </span>
      ),
    },
    {
      id: 'departmentId',
      header: 'Department',
      accessorKey: 'departmentId',
      meta: {
        filterOptions: departmentFilterOptions,
        filterDisabled: !selectedCompany,
        filterPlaceholder: !selectedCompany ? '-- Pilih Company dahulu --' : 'All Department',
      },
      cell: ({ row }) => (
        <span className="text-secondary">
          {row.original.department?.name || '-'}
        </span>
      ),
    },
    {
      id: 'businessOwnerId',
      header: 'PIC Client',
      accessorKey: 'businessOwnerId',
      meta: {
        filterOptions: businessOwnerFilterOptions,
        filterPlaceholder: 'All PIC Client',
      },
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium text-on-background">
            {row.original.businessOwner?.name || row.original.picClient || '-'}
          </span>
          {row.original.businessOwner?.title && (
            <span className="text-[11px] text-secondary">
              {row.original.businessOwner.title}
            </span>
          )}
        </div>
      ),
    },
    {
      id: 'picInternal',
      header: 'PIC Internal',
      accessorKey: 'picInternal',
      meta: {
        filterOptions: picInternalFilterOptions,
        filterPlaceholder: 'All PIC Internal',
      },
      cell: ({ row }) => (
        <span className="font-medium text-on-background">
          {row.original.picInternal || '-'}
        </span>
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
      header: 'Jadwal Plan',
      accessorFn: (row) => {
        if (!row.startDate && !row.endDate) return '-';
        return `${formatDate(row.startDate, 'short')} - ${formatDate(row.endDate, 'short')}`;
      },
      meta: {
        filterType: 'dateRange',
      },
      cell: ({ row }) => {
        const hasDate = Boolean(row.original.startDate || row.original.endDate);
        if (!hasDate) return <span className="text-secondary/50 text-xs">-</span>;

        return (
          <div className="flex items-center gap-1.5 text-xs text-secondary whitespace-nowrap" title="Jadwal Kesepakatan Awal">
            <Calendar className="w-3.5 h-3.5 text-secondary/70 shrink-0" />
            <span className="font-medium">
              {formatDate(row.original.startDate, 'short')} - {formatDate(row.original.endDate, 'short')}
            </span>
          </div>
        );
      },
    },
    {
      id: 'actualMandays',
      header: 'Mandays Actual',
      accessorKey: 'actualMandays',
      cell: ({ row }) => (
        <span className="font-mono font-bold text-primary">
          {Math.round(row.original.actualMandays || 0)} md
        </span>
      ),
    },
    {
      id: 'progressPct',
      header: 'Progress',
      accessorKey: 'progressPct',
      cell: ({ row }) => {
        const progress = row.original.progressPct || 0;
        return (
          <div className="flex items-center gap-3">
            <div className="w-24 bg-surface-container-high rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-primary h-full rounded-full transition-all duration-350"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
            <span className="text-xs font-semibold text-secondary min-w-[28px]">{progress}%</span>
          </div>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      meta: {
        filterOptions: [
          { label: 'Planning', value: ProjectStatus.PLANNING },
          { label: 'In Progress', value: ProjectStatus.IN_PROGRESS },
          { label: 'SIT', value: ProjectStatus.SIT },
          { label: 'UAT', value: ProjectStatus.UAT },
          { label: 'Pentest', value: ProjectStatus.PENTEST },
          { label: 'FUT', value: ProjectStatus.FUT },
          { label: 'On Hold', value: ProjectStatus.ON_HOLD },
          { label: 'Closed', value: ProjectStatus.CLOSED },
          { label: 'Cancelled', value: ProjectStatus.CANCELLED },
        ],
      },
      cell: ({ row }) => (
        <StatusBadge status={row.original.status || ProjectStatus.PLANNING} />
      ),
    },
    {
      id: 'isBilled',
      header: 'Billing Status',
      accessorKey: 'isBilled',
      meta: {
        filterPlaceholder: 'All',
        filterOptions: [
          { label: 'Billed', value: 'true' },
          { label: 'Unbilled', value: 'false' },
        ],
      },
      cell: ({ row }) => {
        const isBilled = Boolean(row.original.isBilled);
        return isBilled ? (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 whitespace-nowrap">
            Billed
          </span>
        ) : (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 whitespace-nowrap">
            Unbilled
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      meta: { className: 'text-right w-28' },
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1.5 items-center">
          <button
            type="button"
            onClick={() => navigate(`/projects/${row.original.id}/timeline`)}
            className="p-1.5 bg-surface border border-outline-variant hover:border-primary/40 hover:bg-surface-container-low rounded-lg text-primary transition-all shadow-2xs cursor-pointer"
            title="Timeline"
          >
            <Calendar className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/projects/${row.original.id}`)}
            className="p-1.5 bg-surface border border-outline-variant hover:border-primary/40 hover:bg-surface-container-low rounded-lg text-secondary hover:text-primary transition-all shadow-2xs cursor-pointer"
            title="Edit Project"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeletingProject({ id: row.original.id, code: row.original.projectCode })}
            className="p-1.5 bg-surface border border-outline-variant hover:border-error/40 hover:bg-error/5 rounded-lg text-error transition-all shadow-2xs cursor-pointer"
            title="Delete Project"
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
        title="Projects"
        description="Manage enterprise projects, timelines, mandays, and billing status."
        icon={FolderKanban}
      />

      <DataTable
        data={projects}
        columns={columns}
        isLoading={isLoading}
        searchPlaceholder="Search projects..."
        onAdd={() => navigate('/projects/new')}
        addLabel="New Project"
        totalItems={totalItems}
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        onSearchChange={setSearch}
        onSortChange={handleSortChange}
        onFilterChange={handleFilterChange}
        columnFilters={columnFilters}
        defaultShowFilters={true}
        onRefresh={refetch}
        exportFilename="project-list"
        emptyTitle="No Projects Found"
        emptyDescription="Try adjusting your search keywords or column filters."
      />

      {/* Confirm Dialog for Delete Project */}
      <ConfirmDialog
        isOpen={Boolean(deletingProject)}
        onClose={() => setDeletingProject(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Project?"
        message={`Are you sure you want to delete project "${deletingProject?.code || ''}"? All activities and timeline records will be permanently removed.`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}


