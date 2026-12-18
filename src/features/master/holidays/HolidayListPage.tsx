import { useState, useMemo, useEffect } from 'react';
import { 
  Edit, 
  Trash2, 
  CalendarDays, 
  ChevronDown,
  Info
} from 'lucide-react';
import { 
  useGetHolidayYears,
  useGetHolidays, 
  useCreateHoliday, 
  useUpdateHoliday, 
  useDeleteHoliday
} from '@/modules/master/holidays/hooks/useHolidays';
import DataTable, { type ColumnDef } from '@/shared/components/DataTable';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { PageHeader } from '@/shared/components/common/PageHeader';
import { HolidayModalForm } from './components/HolidayModalForm';
import { formatDate } from '@/shared/lib/formatter';
import type { Holiday, CreateHolidayInput } from '@/modules/master/holidays/types';

export function HolidayListPage() {
  const currentYear = new Date().getFullYear();
  const { data: dbYears = [] } = useGetHolidayYears();

  const availableYears = useMemo(() => {
    const list = [...dbYears];
    if (!list.includes(currentYear)) {
      list.push(currentYear);
    }
    return list.sort((a, b) => b - a);
  }, [dbYears, currentYear]);

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);
  const [deletingHoliday, setDeletingHoliday] = useState<Holiday | null>(null);

  // If initial selectedYear is not in availableYears when dbYears loads, update to the most relevant year
  useEffect(() => {
    if (availableYears.length > 0 && !availableYears.includes(selectedYear)) {
      setSelectedYear(availableYears[0]);
    }
  }, [availableYears, selectedYear]);

  const { data: holidays = [], isLoading, refetch } = useGetHolidays(selectedYear);
  const createMutation = useCreateHoliday();
  const updateMutation = useUpdateHoliday();
  const deleteMutation = useDeleteHoliday();

  const handleOpenAdd = () => {
    setEditingHoliday(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (holiday: Holiday) => {
    setEditingHoliday(holiday);
    setIsModalOpen(true);
  };

  const handleFormSubmit = (data: CreateHolidayInput) => {
    if (editingHoliday) {
      updateMutation.mutate(
        { id: editingHoliday.id, data },
        {
          onSuccess: () => {
            setIsModalOpen(false);
            setEditingHoliday(null);
            refetch();
          },
        }
      );
    } else {
      createMutation.mutate(data, {
        onSuccess: () => {
          setIsModalOpen(false);
          refetch();
        },
      });
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingHoliday) return;
    deleteMutation.mutate(deletingHoliday.id, {
      onSuccess: () => {
        setDeletingHoliday(null);
        refetch();
      },
    });
  };

  const columns: ColumnDef<Holiday, any>[] = [
    {
      id: 'holidayDate',
      header: 'Tanggal Libur',
      accessorKey: 'holidayDate',
      meta: {
        filterType: 'date',
      },
      filterFn: (row, columnId, filterValue) => {
        if (!filterValue) return true;
        const cellValue = row.getValue(columnId) as string;
        if (!cellValue) return false;
        return cellValue === filterValue || cellValue.startsWith(filterValue);
      },
      cell: ({ row }) => {
        const d = new Date(row.original.holidayDate);
        const dayName = new Intl.DateTimeFormat('id-ID', { weekday: 'long' }).format(d);
        const dateFormatted = formatDate(row.original.holidayDate, 'long');

        return (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex flex-col items-center justify-center shrink-0">
              <span className="text-[10px] uppercase font-bold text-red-600 leading-none">
                {dayName.substring(0, 3)}
              </span>
              <span className="text-sm font-extrabold text-red-600 font-mono leading-tight">
                {d.getDate()}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-semibold text-on-background">{dateFormatted}</span>
              <span className="text-xs text-secondary">{dayName}</span>
            </div>
          </div>
        );
      },
    },
    {
      id: 'name',
      header: 'Nama Hari Libur',
      accessorKey: 'name',
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="font-bold text-on-background">{row.original.name}</span>
        </div>
      ),
    },
    {
      id: 'actions',
      header: 'Aksi',
      meta: { className: 'text-right w-24' },
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1 items-center">
          <button
            onClick={() => handleOpenEdit(row.original)}
            className="p-1.5 hover:bg-surface-container-high rounded-lg text-primary transition-all cursor-pointer"
            title="Edit Hari Libur"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => setDeletingHoliday(row.original)}
            className="p-1.5 hover:bg-surface-container-high rounded-lg text-error hover:bg-error/5 transition-all cursor-pointer"
            title="Hapus Hari Libur"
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
        title="National Holidays"
        description="Manage yearly national holidays for accurate timeline validation and mandays calculation."
        icon={CalendarDays}
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="yearFilterSelect" className="text-xs font-bold text-secondary uppercase tracking-wider">
              Year:
            </label>
            <div className="relative min-w-[130px]">
              <select
                id="yearFilterSelect"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="w-full pl-3.5 pr-8 py-2 bg-surface border border-outline-variant rounded-lg text-xs font-bold text-on-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer shadow-sm appearance-none"
              >
                {availableYears.map(year => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-secondary absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        }
      />

      {/* Info Banner */}
      <div className="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant shadow-sm flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/10 text-primary border border-primary/20 shrink-0">
          <Info className="w-5 h-5" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-on-background">
            Year {selectedYear}: {holidays.length} Registered Holidays
          </h4>
          <p className="text-xs text-secondary mt-0.5">
            All listed dates are automatically excluded from working mandays calculations and highlighted on the Project Gantt Chart.
          </p>
        </div>
      </div>

      {/* DataTable */}
      <DataTable
        data={holidays}
        columns={columns}
        isLoading={isLoading}
        searchPlaceholder="Search holidays by name or date..."
        onAdd={handleOpenAdd}
        addLabel="Add Holiday"
        onRefresh={refetch}
        exportFilename={`holidays-${selectedYear}`}
        emptyTitle="No Holidays Found"
        emptyDescription={`No national holidays registered for ${selectedYear}.`}
      />

      {/* Modal Form */}
      <HolidayModalForm
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingHoliday(null);
        }}
        onSubmit={handleFormSubmit}
        holiday={editingHoliday}
        selectedYear={selectedYear}
        isLoading={createMutation.isPending || updateMutation.isPending}
      />

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingHoliday)}
        onClose={() => setDeletingHoliday(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Holiday?"
        message={`Are you sure you want to delete holiday "${deletingHoliday?.name || ''}" (${deletingHoliday?.holidayDate || ''})?`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
