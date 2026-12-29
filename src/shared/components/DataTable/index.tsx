import { useState, useMemo, type ReactNode } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  flexRender,
  type SortingState,
  type ColumnFiltersState,
  type ColumnDef,
  type Row,
  type RowData,
} from '@tanstack/react-table'
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Search,
  Download,
  Filter,
  X,
  RotateCw,
  Plus,
} from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { EmptyState } from '@/shared/components/common/EmptyState'

// Extend TanStack ColumnMeta for custom props (className, filterOptions)
declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    className?: string
    filterOptions?: (string | { label: string; value: string })[]
    filterType?: 'text' | 'number' | 'date' | 'dateRange'
    filterDisabled?: boolean
    filterPlaceholder?: string
  }
}

// Re-export ColumnDef so consumer pages keep the same import path
export type { ColumnDef }

interface DateRangeFilterValue {
  from?: string;
  to?: string;
}

interface DataTableProps<T> {
  data: T[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<T, any>[]
  searchPlaceholder?: string
  searchKey?: keyof T
  onAdd?: () => void
  addLabel?: string
  isLoading?: boolean
  itemsPerPage?: number
  exportFilename?: string
  // Server-side pagination props
  totalItems?: number
  currentPage?: number
  onPageChange?: (page: number) => void
  // Server-side search, filter, sort
  onSearchChange?: (searchTerm: string) => void
  onFilterChange?: (filters: ColumnFiltersState) => void
  columnFilters?: ColumnFiltersState
  defaultShowFilters?: boolean
  onSortChange?: (sorting: SortingState) => void
  onExport?: () => void
  // Row selection props
  rowSelection?: Record<string, boolean>
  onRowSelectionChange?: (rowSelection: Record<string, boolean>) => void
  hideFilter?: boolean
  hideExport?: boolean
  toolbarActions?: ReactNode
  showSelection?: boolean
  emptyTitle?: string
  emptyDescription?: string
  onRefresh?: () => void
  onEdit?: (row: T) => void
  onDelete?: (row: T) => void
  onView?: (row: T) => void
  onPerPageChange?: (perPage: number) => void
  customActions?: (row: T) => ReactNode
}

export default function DataTable<T>({
  data,
  columns,
  searchPlaceholder,
  searchKey,
  onAdd,
  addLabel,
  isLoading = false,
  itemsPerPage = 10,
  exportFilename = 'data-export',
  totalItems,
  currentPage: externalPage,
  onPageChange,
  onSearchChange,
  onFilterChange,
  columnFilters: externalColumnFilters,
  defaultShowFilters = false,
  onSortChange,
  onExport,
  rowSelection: externalRowSelection,
  onRowSelectionChange,
  hideFilter = false,
  hideExport = false,
  toolbarActions,
  showSelection,
  emptyTitle = 'No data found',
  emptyDescription = 'Try adjusting your search keywords or filter criteria.',
  onRefresh,
}: Readonly<DataTableProps<T>>) {
  const shouldShowSelection = showSelection ?? Boolean(onRowSelectionChange || externalRowSelection)
  const [searchTerm, setSearchTerm] = useState('')
  const [showFilters, setShowFilters] = useState(defaultShowFilters)
  const [sorting, setSorting] = useState<SortingState>([])
  const [internalColumnFilters, setInternalColumnFilters] = useState<ColumnFiltersState>([])
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: itemsPerPage })
  const [internalRowSelection, setInternalRowSelection] = useState<Record<string, boolean>>({})

  const isServerSide = totalItems !== undefined && onPageChange !== undefined
  const effectiveColumnFilters = externalColumnFilters ?? internalColumnFilters

  const processedColumns = useMemo(() => {
    return columns.map(col => {
      if (col.meta?.filterType === 'dateRange' && !col.filterFn) {
        return {
          ...col,
          filterFn: (row: Row<T>, columnId: string, value: DateRangeFilterValue | undefined) => {
            if (!value || (!value.from && !value.to)) return true
            const rowVal = row.getValue(columnId)
            if (!rowVal) return false
            const dateStr = String(rowVal).split('T')[0]
            if (value.from && dateStr < value.from) return false
            if (value.to && dateStr > value.to) return false
            return true
          }
        }
      }
      return col
    })
  }, [columns])

  const table = useReactTable({
    data,
    columns: processedColumns,
    state: {
      sorting,
      columnFilters: effectiveColumnFilters,
      globalFilter: searchTerm,
      rowSelection: externalRowSelection ?? internalRowSelection,
      ...(!isServerSide ? { pagination } : {}),
    },
    onRowSelectionChange: (updater) => {
      const next = typeof updater === 'function'
        ? updater(externalRowSelection ?? internalRowSelection)
        : updater

      if (onRowSelectionChange) {
        onRowSelectionChange(next)
      } else {
        setInternalRowSelection(next)
      }
    },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater
      setSorting(next)
      if (isServerSide) {
        onSortChange?.(next)
        onPageChange?.(1)
      }
    },
    onColumnFiltersChange: (updater) => {
      const next = typeof updater === 'function' ? updater(effectiveColumnFilters) : updater
      if (externalColumnFilters === undefined) {
        setInternalColumnFilters(next)
      }
      if (isServerSide) {
        onFilterChange?.(next)
        onPageChange?.(1)
      }
    },
    onGlobalFilterChange: (value) => {
      setSearchTerm(value)
      if (isServerSide) {
        onSearchChange?.(value)
        onPageChange?.(1)
      }
    },
    ...(!isServerSide ? { onPaginationChange: setPagination } : {}),
    getCoreRowModel: getCoreRowModel(),
    ...(isServerSide
      ? {
        manualPagination: true,
        manualFiltering: true,
        manualSorting: true,
        pageCount: Math.ceil((totalItems || 0) / itemsPerPage),
      }
      : {
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        getSortedRowModel: getSortedRowModel(),
      }),
    globalFilterFn: (row, _columnId, filterValue): boolean => {
      const searchTerm = String(filterValue).toLowerCase()
      if (!searchTerm) return true

      if (searchKey) {
        const value = row.original[searchKey]
        return String(value ?? '').toLowerCase().includes(searchTerm)
      }

      // Search across all cells in the row
      return row.getVisibleCells().some(cell => {
        const value = cell.getValue()
        return String(value ?? '').toLowerCase().includes(searchTerm)
      })
    },
  })

  // Pagination values
  const currentPage = isServerSide ? Number(externalPage || 1) : (pagination.pageIndex + 1)
  const totalCount = isServerSide ? (totalItems || 0) : table.getFilteredRowModel().rows.length
  const totalPages = Math.ceil(totalCount / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const displayRows = table.getRowModel().rows

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      if (isServerSide) {
        onPageChange!(newPage)
      } else {
        setPagination(prev => ({ ...prev, pageIndex: newPage - 1 }))
      }
    }
  }

  const clearFilters = () => {
    if (externalColumnFilters === undefined) {
      setInternalColumnFilters([])
    }
    setSearchTerm('')
    if (isServerSide) {
      onSearchChange?.('')
      onFilterChange?.([])
      onPageChange?.(1)
    } else {
      setPagination(prev => ({ ...prev, pageIndex: 0 }))
    }
  }

  const downloadCSV = () => {
    if (isServerSide && onExport) {
      onExport()
      return
    }

    const rowsData = isServerSide
      ? table.getRowModel().rows
      : table.getFilteredRowModel().rows
    if (rowsData.length === 0) return

    const exportableColumns = table.getAllLeafColumns().filter(col => col.accessorFn != null)

    const headers = exportableColumns
      .map(col => {
        const header = col.columnDef.header
        return typeof header === 'string' ? header : col.id
      })
      .join(',')

    const rows = rowsData
      .map(row =>
        exportableColumns
          .map(col => {
            const val = row.getValue(col.id)
            const escaped = String(val ?? '').replace(/"/g, '""')
            return `"${escaped}"`
          })
          .join(',')
      )
      .join('\n')

    const csvContent = `${headers}\n${rows}`
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `${exportFilename}-${new Date().toISOString().split('T')[0]}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Count active filters
  const activeFiltersCount = effectiveColumnFilters.length

  // Get filterable columns for filter panel
  const filterableColumns = table.getAllLeafColumns().filter(col => col.getCanFilter() && col.accessorFn != null)

  return (
    <div className="w-full bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant overflow-hidden flex flex-col">
      {/* Table Toolbar */}
      <div className="p-4 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary" />
          <input
            type="text"
            placeholder={searchPlaceholder || 'Search...'}
            value={searchTerm}
            onChange={(e) => {
              const value = e.target.value
              setSearchTerm(value)
              if (isServerSide) {
                onSearchChange?.(value)
                onPageChange?.(1)
              } else {
                setPagination(prev => ({ ...prev, pageIndex: 0 }))
              }
            }}
            className={cn(
              'w-full pl-9 pr-4 py-2 rounded-lg border border-outline-variant',
              'text-xs bg-surface text-on-background placeholder:text-secondary',
              'focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary',
              'transition-all'
            )}
          />
        </div>

        {/* Actions Menu */}
        <div className="flex items-center gap-2 flex-wrap justify-end sm:justify-start w-full sm:w-auto">
          {!hideFilter && (
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                "relative inline-flex items-center gap-1.5 px-3 py-2 border border-outline-variant bg-surface rounded-lg text-secondary hover:bg-surface-container-low hover:text-on-background transition-all text-xs font-bold shadow-sm cursor-pointer",
                showFilters && "bg-surface-container-low text-on-background border-primary/40",
                activeFiltersCount > 0 && "border-primary text-primary"
              )}
              title="Filters"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filter</span>
              {activeFiltersCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 bg-primary text-on-primary text-[10px] font-bold rounded-full">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          )}
          {toolbarActions}
          {!hideExport && (
            <button
              type="button"
              onClick={downloadCSV}
              disabled={displayRows.length === 0}
              title="Export CSV"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 border border-outline-variant bg-surface rounded-lg text-secondary hover:bg-surface-container-low hover:text-on-background transition-all text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              title="Refresh"
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-2 border border-outline-variant bg-surface rounded-lg text-secondary hover:bg-surface-container-low hover:text-on-background transition-all text-xs font-bold shadow-sm cursor-pointer",
                isLoading && "text-primary border-primary/40"
              )}
            >
              <RotateCw className={cn("w-3.5 h-3.5", isLoading && "animate-spin text-primary")} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          )}
          {onAdd && (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-on-primary text-xs font-bold rounded-lg shadow-sm hover:bg-primary/90 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{addLabel || 'Add New'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="p-4 bg-surface-container-low/40 border-b border-outline-variant">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-secondary">Column Filters</h3>
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs text-primary hover:underline font-bold cursor-pointer"
            >
              Reset All
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {filterableColumns.map((column) => {
              const meta = column.columnDef.meta
              const headerText = typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id
              return (
                <div key={column.id} className="space-y-1">
                  <label className="text-[11px] font-bold text-secondary ml-0.5">
                    {headerText}
                  </label>
                  {meta?.filterOptions ? (
                    <select
                      value={(column.getFilterValue() as string) || ''}
                      disabled={meta.filterDisabled}
                      onChange={(e) => {
                        const value = e.target.value || undefined
                        column.setFilterValue(value)
                        if (!isServerSide) {
                          setPagination(prev => ({ ...prev, pageIndex: 0 }))
                        }
                      }}
                      className={cn(
                        "w-full px-3 py-1.5 text-xs rounded-lg border border-outline-variant bg-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-on-background transition-all",
                        meta.filterDisabled
                          ? "bg-surface-container-low text-secondary/50 cursor-not-allowed opacity-75"
                          : "cursor-pointer"
                      )}
                    >
                      <option value="">{meta.filterPlaceholder || 'All'}</option>
                      {meta.filterOptions.map((opt) => {
                        const label = typeof opt === 'string' ? opt : opt.label
                        const val = typeof opt === 'string' ? opt : opt.value
                        return <option key={val} value={val}>{label}</option>
                      })}
                    </select>
                  ) : meta?.filterType === 'dateRange' ? (
                    <div className="relative flex items-center gap-1 w-full">
                      <input
                        type="date"
                        value={((column.getFilterValue() as DateRangeFilterValue | undefined)?.from) || ''}
                        onChange={(e) => {
                          const from = e.target.value || undefined
                          const currentVal = (column.getFilterValue() as DateRangeFilterValue | undefined) || {}
                          let to = currentVal.to
                          if (from && to && from > to) {
                            to = from
                          }
                          const next = (from || to) ? { from, to } : undefined
                          column.setFilterValue(next)
                          if (!isServerSide) {
                            setPagination(prev => ({ ...prev, pageIndex: 0 }))
                          }
                        }}
                        onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()}
                        title="From Date"
                        className="w-1/2 px-2 py-1.5 text-[11px] rounded-lg border border-outline-variant bg-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-on-background cursor-pointer"
                      />
                      <span className="text-[10px] text-secondary font-medium shrink-0">-</span>
                      <input
                        type="date"
                        value={((column.getFilterValue() as DateRangeFilterValue | undefined)?.to) || ''}
                        min={((column.getFilterValue() as DateRangeFilterValue | undefined)?.from) || undefined}
                        onChange={(e) => {
                          const to = e.target.value || undefined
                          const currentVal = (column.getFilterValue() as DateRangeFilterValue | undefined) || {}
                          const from = currentVal.from
                          const next = (from || to) ? { from, to } : undefined
                          column.setFilterValue(next)
                          if (!isServerSide) {
                            setPagination(prev => ({ ...prev, pageIndex: 0 }))
                          }
                        }}
                        onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()}
                        title="To Date"
                        className="w-1/2 px-2 py-1.5 text-[11px] rounded-lg border border-outline-variant bg-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-on-background cursor-pointer"
                      />
                      {Boolean(column.getFilterValue()) && (
                        <button
                          type="button"
                          onClick={() => {
                            column.setFilterValue(undefined)
                            if (!isServerSide) {
                              setPagination(prev => ({ ...prev, pageIndex: 0 }))
                            }
                          }}
                          className="text-secondary hover:text-on-background cursor-pointer shrink-0 ml-0.5"
                          title="Clear date range filter"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="relative">
                      <input
                        type={meta?.filterType || 'text'}
                        value={(column.getFilterValue() as string) || ''}
                        onChange={(e) => {
                          const value = e.target.value || undefined
                          column.setFilterValue(value)
                          if (!isServerSide) {
                            setPagination(prev => ({ ...prev, pageIndex: 0 }))
                          }
                        }}
                        onClick={(e) => {
                          if (meta?.filterType === 'date') {
                            (e.currentTarget as HTMLInputElement).showPicker?.();
                          }
                        }}
                        placeholder={`Filter ${headerText}...`}
                        className={cn(
                          "w-full px-3 py-1.5 text-xs rounded-lg border border-outline-variant bg-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-on-background",
                          meta?.filterType === 'date' && "cursor-pointer"
                        )}
                      />
                      {Boolean(column.getFilterValue()) && (
                        <button
                          type="button"
                          onClick={() => {
                            column.setFilterValue(undefined)
                            if (!isServerSide) {
                              setPagination(prev => ({ ...prev, pageIndex: 0 }))
                            }
                          }}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-secondary hover:text-on-background cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Table Container */}
      <div className="overflow-x-auto w-full">
        <table className="w-full text-xs text-left border-collapse whitespace-nowrap">
          <thead>
            {table.getHeaderGroups().map(headerGroup => (
              <tr key={headerGroup.id} className="bg-surface-container-low border-b border-outline-variant text-secondary font-bold uppercase tracking-wider">
                {shouldShowSelection && (
                  <th className="py-3.5 px-4 w-10 text-center">
                    <input
                      type="checkbox"
                      className="rounded border-outline-variant text-primary focus:ring-primary cursor-pointer"
                      checked={table.getIsAllRowsSelected()}
                      onChange={table.getToggleAllRowsSelectedHandler()}
                    />
                  </th>
                )}
                {headerGroup.headers.map(header => {
                  const meta = header.column.columnDef.meta
                  const canSort = header.column.getCanSort()
                  return (
                    <th
                      key={header.id}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      className={cn(
                        'py-3.5 px-4 select-none font-bold text-xs uppercase tracking-wider',
                        canSort && 'cursor-pointer hover:bg-surface-container-high/50 transition-colors',
                        meta?.className
                      )}
                    >
                      <div className={cn(
                        "flex items-center gap-1",
                        meta?.className?.includes('text-right') && "justify-end",
                        meta?.className?.includes('text-center') && "justify-center"
                      )}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                        {canSort && (
                          {
                            asc: <ChevronUp size={14} className="text-primary" />,
                            desc: <ChevronDown size={14} className="text-primary" />,
                          }[header.column.getIsSorted() as string] ?? <ChevronUp size={14} className="opacity-0 hover:opacity-50" />
                        )}
                      </div>
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-outline-variant/60 text-on-background">
            {isLoading ? (
              ['row-1', 'row-2', 'row-3', 'row-4', 'row-5'].map((rowKey) => (
                <tr key={rowKey} className="animate-pulse">
                  {shouldShowSelection && (
                    <td className="py-3.5 px-4"><div className="w-4 h-4 bg-surface-container-high rounded mx-auto" /></td>
                  )}
                  {columns.map((col, colIdx) => (
                    <td key={col.id || `skeleton-col-${colIdx}`} className="py-3.5 px-4">
                      <div className="h-4 bg-surface-container-high rounded w-full max-w-[80%]" />
                    </td>
                  ))}
                </tr>
              ))
            ) : displayRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (shouldShowSelection ? 1 : 0)} className="p-0">
                  <EmptyState title={emptyTitle} description={emptyDescription} />
                </td>
              </tr>
            ) : (
              displayRows.map((row) => (
                <tr key={row.id} className="hover:bg-surface-container-low/50 transition-colors group">
                  {shouldShowSelection && (
                    <td className="py-3.5 px-4 text-center">
                      <input
                        type="checkbox"
                        className="rounded border-outline-variant text-primary focus:ring-primary cursor-pointer"
                        checked={row.getIsSelected()}
                        onChange={row.getToggleSelectedHandler()}
                      />
                    </td>
                  )}
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta
                    return (
                      <td key={cell.id} className={cn('py-3.5 px-4 text-xs', meta?.className)}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    )
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {!isLoading && totalCount > 0 && (
        <div className="px-5 py-4 border-t border-outline-variant bg-surface-container-lowest flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-secondary">
            Showing <span className="font-semibold text-on-background">{startIndex + 1}</span> -{' '}
            <span className="font-semibold text-on-background">{Math.min(startIndex + itemsPerPage, totalCount)}</span> of{' '}
            <span className="font-semibold text-on-background">{totalCount}</span> entries
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="p-1.5 rounded border border-outline-variant text-secondary hover:bg-surface-container-low disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="flex items-center gap-1 px-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => {
                  if (totalPages <= 5) return true
                  return Math.abs(p - currentPage) <= 1 || p === 1 || p === totalPages
                })
                .reduce<(number | string)[]>((acc, p, idx, arr) => {
                  if (idx > 0 && p - (arr[idx - 1] as number) > 1) {
                    acc.push('...')
                  }
                  acc.push(p)
                  return acc
                }, [])
                .map((item, index) =>
                  typeof item === 'number' ? (
                    <button
                      type="button"
                      key={item}
                      onClick={() => handlePageChange(item)}
                      className={cn(
                        "w-7 h-7 flex items-center justify-center rounded-md text-xs font-semibold transition-colors cursor-pointer",
                        item === currentPage
                          ? "bg-primary text-on-primary font-bold"
                          : "text-secondary hover:bg-surface-container-low hover:text-on-background"
                      )}
                    >
                      {item}
                    </button>
                  ) : (
                    <span key={`dots-${index}`} className="px-1 text-xs text-secondary font-bold">
                      ...
                    </span>
                  )
                )}
            </div>
            <button
              type="button"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded border border-outline-variant text-secondary hover:bg-surface-container-low disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
