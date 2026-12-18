import {
  LayoutDashboard,
  Layers,
  FolderKanban,
  CalendarClock,
  Bug,
  FileClock,
  ReceiptText,
  Receipt,
  ChevronDown,
  ArrowUpRight
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend, LineChart, Line, CartesianGrid } from 'recharts';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGetProjects } from '@/modules/projects/hooks/useProjects';
import { useGetSupportTickets } from '@/modules/support/hooks/useSupportTickets';
import { useGetPurchaseOrders } from '@/modules/purchase-orders/hooks/usePurchaseOrders';
import { useGetCompanies } from '@/modules/master/companies/hooks/useCompanies';
import { useGetDepartments } from '@/modules/master/departments/hooks/useDepartments';
import { parseLocalDate } from '@/shared/lib/formatter';
import { PageHeader } from '@/shared/components/common/PageHeader';
import { StatCard } from '@/shared/components/common/StatCard';
import { EmptyState, LoadingState } from '@/shared/components/common/EmptyState';

function getDateRange(startInput?: string | null, endInput?: string | null, fallbackInput?: string | null): { start: Date; end: Date } | null {
  const parsedStart = parseLocalDate(startInput) || parseLocalDate(fallbackInput);
  const parsedEnd = parseLocalDate(endInput);

  let start = parsedStart || parsedEnd;
  let end = parsedEnd || parsedStart;

  if (!start || !end) return null;
  if (end < start) {
    const tmp = start;
    start = end;
    end = tmp;
  }
  return { start, end };
}

function addYearsFromRange(years: Set<number>, startInput?: string | null, endInput?: string | null, fallbackInput?: string | null) {
  const range = getDateRange(startInput, endInput, fallbackInput);
  if (!range) return;
  const startYear = range.start.getFullYear();
  const endYear = range.end.getFullYear();
  for (let y = startYear; y <= endYear; y++) {
    years.add(y);
  }
}

export function DashboardPage() {
  const { data: projectsRes, isLoading: isProjectsLoading } = useGetProjects({ perPage: 1000 });
  const { data: ticketsRes, isLoading: isTicketsLoading } = useGetSupportTickets({ perPage: 1000 });
  const { data: posRes, isLoading: isPOsLoading } = useGetPurchaseOrders({ perPage: 1000 });
  const { data: companies = [] } = useGetCompanies();

  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');

  const { data: departments = [] } = useGetDepartments(selectedCompanyId || undefined);

  const projects = useMemo(() => projectsRes?.data ?? [], [projectsRes?.data]);
  const tickets = useMemo(() => ticketsRes?.data ?? [], [ticketsRes?.data]);
  const purchaseOrders = useMemo(() => posRes?.data ?? [], [posRes?.data]);

  // Get available years from projects (actual/plan dates), tickets, and POs
  const availableYears = useMemo(() => {
    const years = new Set<number>();

    projects.forEach(p => {
      addYearsFromRange(years, p.actualStart || p.startDate, p.actualEnd || p.endDate);
    });

    tickets.forEach(t => {
      addYearsFromRange(years, t.startDate, t.endDate);
    });

    purchaseOrders.forEach(po => {
      addYearsFromRange(years, po.startDate, po.endDate, po.createdAt);
    });

    const currentYear = new Date().getFullYear();
    years.add(currentYear);

    return Array.from(years).sort((a, b) => b - a);
  }, [projects, tickets, purchaseOrders]);

  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

  // Filter projects based on actual date range overlap with selectedYear, company, and department
  const filteredProjects = useMemo(() => {
    const yearStart = new Date(selectedYear, 0, 1);
    const yearEnd = new Date(selectedYear, 11, 31, 23, 59, 59, 999);

    return projects.filter(p => {
      const range = getDateRange(p.actualStart || p.startDate, p.actualEnd || p.endDate);
      const matchYear = range !== null && range.start <= yearEnd && range.end >= yearStart;
      const matchCompany = !selectedCompanyId || p.companyId === selectedCompanyId;
      const matchDepartment = !selectedDepartmentId || p.departmentId === selectedDepartmentId;
      return matchYear && matchCompany && matchDepartment;
    });
  }, [projects, selectedYear, selectedCompanyId, selectedDepartmentId]);

  const filteredTickets = useMemo(() => {
    const yearStart = new Date(selectedYear, 0, 1);
    const yearEnd = new Date(selectedYear, 11, 31, 23, 59, 59, 999);

    return tickets.filter(t => {
      const range = getDateRange(t.startDate, t.endDate);
      const matchYear = range !== null && range.start <= yearEnd && range.end >= yearStart;
      const matchCompany = !selectedCompanyId || t.companyId === selectedCompanyId;
      const matchDepartment = !selectedDepartmentId || t.departmentId === selectedDepartmentId;
      return matchYear && matchCompany && matchDepartment;
    });
  }, [tickets, selectedYear, selectedCompanyId, selectedDepartmentId]);

  // Filter POs based on date range overlap with selectedYear, company, and department
  const filteredPOs = useMemo(() => {
    const yearStart = new Date(selectedYear, 0, 1);
    const yearEnd = new Date(selectedYear, 11, 31, 23, 59, 59, 999);

    return purchaseOrders.filter(po => {
      const range = getDateRange(po.startDate, po.endDate, po.createdAt);
      const matchYear = range !== null && range.start <= yearEnd && range.end >= yearStart;
      const matchCompany = !selectedCompanyId || po.companyId === selectedCompanyId;
      const matchDepartment = !selectedDepartmentId || po.departmentId === selectedDepartmentId;
      return matchYear && matchCompany && matchDepartment;
    });
  }, [purchaseOrders, selectedYear, selectedCompanyId, selectedDepartmentId]);

  // Derived Metrics
  const totalProjects = filteredProjects.length;
  const totalTickets = filteredTickets.length;
  const totalWorkItems = totalProjects + totalTickets;

  const unbilledProjects = useMemo(
    () => filteredProjects.filter(p => !p.isBilled),
    [filteredProjects]
  );
  const totalUnbilledProjects = unbilledProjects.length;
  const unbilledMandays = useMemo(
    () => unbilledProjects.reduce((sum, p) => sum + Math.round(p.actualMandays || p.totalMandays || 0), 0),
    [unbilledProjects]
  );

  const totalPOOwedMandays = useMemo(
    () => Number(filteredPOs.reduce((sum, po) => sum + Number(po.remainingUsedMandays ?? 0), 0).toFixed(2)),
    [filteredPOs]
  );

  const barData = useMemo(() => {
    const statusMap = filteredProjects.reduce((acc, p) => {
      const status = p.status || 'UNKNOWN';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(statusMap).map(([name, value]) => ({ name, value }));
  }, [filteredProjects]);

  const pieData = useMemo(() => {
    const customerMap = filteredProjects.reduce((acc, p) => {
      const ownerName = p.businessOwner?.name || p.picClient || 'Unknown';
      acc[ownerName] = (acc[ownerName] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const colors = ['#0052cc', '#7029e1', '#0c56d0', '#5600be', '#0b1c30', '#06b6d4', '#f97316', '#22c55e'];
    return Object.entries(customerMap).map(([name, value], i) => ({
      name,
      value,
      color: colors[i % colors.length]
    }));
  }, [filteredProjects]);

  // Project Trend: count active projects overlapping each month using actualStart & actualEnd
  const trendData = useMemo(() => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyProjects = new Array(12).fill(0);

    filteredProjects.forEach(p => {
      const range = getDateRange(p.actualStart || p.startDate, p.actualEnd || p.endDate);
      if (!range) return;

      for (let m = 0; m < 12; m++) {
        const monthStart = new Date(selectedYear, m, 1);
        const monthEnd = new Date(selectedYear, m + 1, 0, 23, 59, 59, 999);
        if (range.start <= monthEnd && range.end >= monthStart) {
          monthlyProjects[m] += 1;
        }
      }
    });

    return months.map((month, index) => ({
      month,
      count: monthlyProjects[index]
    }));
  }, [filteredProjects, selectedYear]);

  const getStatusColor = (status: string) => {
    const s = status.toUpperCase().replace(/\s+/g, '_');
    if (s === 'IN_PROGRESS' || s === 'IN PROGRESS') return '#f97316';
    if (s === 'CLOSED') return '#22c55e';
    if (s === 'UAT') return '#1e40af';
    if (s === 'PLANNING') return '#16648bff';
    if (s === 'SIT') return '#06b6d4';
    if (s === 'PENTEST') return '#f7eb05ff';
    if (s === 'FUT') return '#8b5cf6';
    if (s === 'ON_HOLD') return '#f5880bff';
    if (s === 'CANCELLED') return '#ef4444';
    return '#0052cc';
  };

  return (
    <div className="flex flex-col gap-6 w-full pb-12">
      {/* Page Header */}
      <PageHeader
        title="Dashboard"
        description="Overview of enterprise project metrics, purchase orders, and support operations."
        icon={LayoutDashboard}
        actions={
          <>
            {/* Company Filter */}
            <div className="relative">
              <select
                value={selectedCompanyId}
                onChange={(e) => {
                  setSelectedCompanyId(e.target.value);
                  setSelectedDepartmentId('');
                }}
                className="px-3.5 py-2 pr-8 border border-outline-variant rounded-lg bg-surface hover:bg-surface-container-low transition-colors text-on-background text-xs font-bold shadow-sm cursor-pointer appearance-none outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                <option value="">All Companies</option>
                {companies.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-secondary" />
            </div>

            {/* Department Filter */}
            <div className="relative">
              <select
                value={selectedDepartmentId}
                onChange={(e) => setSelectedDepartmentId(e.target.value)}
                className="px-3.5 py-2 pr-8 border border-outline-variant rounded-lg bg-surface hover:bg-surface-container-low transition-colors text-on-background text-xs font-bold shadow-sm cursor-pointer appearance-none outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                <option value="">All Departments</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-secondary" />
            </div>

            {/* Year Filter */}
            <div className="relative">
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="px-3.5 py-2 pr-8 border border-outline-variant rounded-lg bg-surface hover:bg-surface-container-low transition-colors text-on-background text-xs font-bold shadow-sm cursor-pointer appearance-none outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                {availableYears.map(year => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-secondary" />
            </div>
          </>
        }
      />

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Projects & Supports"
          value={isProjectsLoading || isTicketsLoading ? '...' : totalWorkItems}
          unit="total"
          icon={Layers}
          tone="blue"
          variant="tinted"
          accentStrip="left"
          footer={
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-300">
                <FolderKanban className="w-3.5 h-3.5" />
                {isProjectsLoading ? '...' : totalProjects} Projects
              </span>
              <span className="text-blue-300 dark:text-blue-700">•</span>
              <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
                <Bug className="w-3.5 h-3.5" />
                {isTicketsLoading ? '...' : totalTickets} Supports
              </span>
            </div>
          }
        />

        <StatCard
          label="Unbilled Projects"
          value={isProjectsLoading ? '...' : totalUnbilledProjects}
          unit="projects"
          subtitle="Projects pending invoicing"
          icon={FileClock}
          tone="amber"
          variant="tinted"
          accentStrip="left"
        />

        <StatCard
          label="Unbilled Actual Mandays"
          value={isProjectsLoading ? '...' : unbilledMandays}
          unit="md"
          subtitle="From unbilled projects"
          icon={CalendarClock}
          tone="violet"
          variant="tinted"
          accentStrip="left"
        />

        <StatCard
          label="PO Remaining Mandays"
          value={isPOsLoading ? '...' : totalPOOwedMandays}
          unit="md"
          subtitle="Outstanding PO balance"
          icon={ReceiptText}
          tone="rose"
          variant="tinted"
          accentStrip="left"
        />
      </div>

      {/* Trend Chart Area */}
      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-5 md:p-6 flex flex-col h-[350px]">
        <div className="flex justify-between items-center mb-5">
          <div>
            <h3 className="text-base font-bold text-on-background">Project Trend ({selectedYear})</h3>
            <p className="text-xs text-secondary mt-0.5">Active projects per month based on actual start and end dates</p>
          </div>
        </div>
        <div className="flex-1 w-full h-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData} margin={{ top: 5, right: 20, bottom: 5, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-outline-variant)" strokeOpacity={0.6} />
              <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'var(--color-secondary)', fontSize: 12 }} dy={10} />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--color-secondary)', fontSize: 12 }}
                width={40}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--color-surface-container-low)',
                  borderRadius: '10px',
                  border: '1px solid var(--color-outline-variant)',
                  color: 'var(--color-on-background)',
                  boxShadow: '0 8px 20px -4px rgb(0 0 0 / 0.25)',
                }}
                labelStyle={{ color: 'var(--color-secondary)', fontWeight: 700, fontSize: 12 }}
                itemStyle={{ color: 'var(--color-on-background)', fontWeight: 600, fontSize: 12 }}
                formatter={(value) => [value, 'Active Projects']}
              />
              <Line type="monotone" dataKey="count" stroke="var(--color-primary)" strokeWidth={3} dot={{ r: 4, fill: 'var(--color-primary)', strokeWidth: 2, stroke: 'var(--color-surface-container-lowest)' }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom Charts Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Bar Chart */}
        <div className="lg:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-5 md:p-6 flex flex-col h-[380px]">
          <div className="flex justify-between items-center mb-5">
            <h3 className="text-base font-bold text-on-background">Projects by Status</h3>
          </div>
          <div className="flex-1 w-full h-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--color-secondary)', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--color-secondary)', fontSize: 12 }} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: 'var(--color-surface-container-low)', opacity: 0.4 }}
                  contentStyle={{
                    backgroundColor: 'var(--color-surface-container-low)',
                    borderRadius: '10px',
                    border: '1px solid var(--color-outline-variant)',
                    color: 'var(--color-on-background)',
                    boxShadow: '0 8px 20px -4px rgb(0 0 0 / 0.25)',
                  }}
                  labelStyle={{ color: 'var(--color-secondary)', fontWeight: 700, fontSize: 12 }}
                  itemStyle={{ color: 'var(--color-on-background)', fontWeight: 600, fontSize: 12 }}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {barData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={getStatusColor(entry.name)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Chart */}
        <div className="lg:col-span-4 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-5 md:p-6 flex flex-col h-[380px]">
          <div className="flex justify-between items-center mb-5">
            <h3 className="text-base font-bold text-on-background">Projects by Business Owner</h3>
          </div>
          <div className="flex-1 w-full h-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={96}
                  paddingAngle={4}
                  dataKey="value"
                  stroke="none"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--color-surface-container-low)',
                    borderRadius: '10px',
                    border: '1px solid var(--color-outline-variant)',
                    color: 'var(--color-on-background)',
                    boxShadow: '0 8px 20px -4px rgb(0 0 0 / 0.25)',
                  }}
                  itemStyle={{ color: 'var(--color-on-background)', fontWeight: 600, fontSize: 12 }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Purchase Orders Area */}
      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-outline-variant flex justify-between items-center gap-3">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold text-on-background">Purchase Orders ({selectedYear})</h3>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-surface-container-high border border-outline-variant text-secondary">
              {filteredPOs.length} PO
            </span>
          </div>
          <Link
            to="/purchase-orders"
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-surface border border-outline-variant hover:border-primary/40 hover:bg-surface-container-low text-primary rounded-lg text-xs font-bold transition-all shadow-sm"
          >
            <span>View All</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {isPOsLoading ? (
          <LoadingState message="Loading purchase orders..." />
        ) : filteredPOs.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={`No Purchase Orders for ${selectedYear}`}
            description="Try selecting a different year, company, or department filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant text-secondary font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">PO Number</th>
                  <th className="py-3.5 px-4">PO Name</th>
                  <th className="py-3.5 px-4">Department</th>
                  <th className="py-3.5 px-4 text-right">Total Mandays</th>
                  <th className="py-3.5 px-4 text-right">Used Mandays</th>
                  <th className="py-3.5 px-4 text-right">Remaining (Owed)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60">
                {filteredPOs.map(po => {
                  const remaining = po.remainingUsedMandays ?? 0;
                  const remainingColor = remaining < 0
                    ? 'text-error font-bold'
                    : remaining > 0
                      ? 'text-amber-600 dark:text-amber-400 font-bold'
                      : 'text-emerald-600 dark:text-emerald-400 font-bold';

                  return (
                    <tr key={po.id} className="hover:bg-surface-container-low/50 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-primary whitespace-nowrap">
                        <Link to={`/purchase-orders/${po.id}`} className="hover:underline">
                          {po.poNumber}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-on-background">
                        {po.poName}
                      </td>
                      <td className="py-3.5 px-4 text-secondary whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-surface-container-high border border-outline-variant text-[11px] font-medium text-on-background">
                          {po.department?.name || '-'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-on-background whitespace-nowrap">
                        {po.totalMandays || 0} md
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex flex-col items-end">
                          <span className="font-bold text-primary">{po.usedMandays || 0} md</span>
                          {(po.usedSupportMandays || 0) > 0 && (
                            <span className="text-[10px] text-secondary">
                              Prj: {po.usedProjectMandays || 0} • Sup: {po.usedSupportMandays || 0}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={`py-3.5 px-4 text-right whitespace-nowrap ${remainingColor}`}>
                        {remaining} md
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
