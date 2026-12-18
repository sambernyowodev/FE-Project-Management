import { Users, CheckCircle2, AlertCircle, TicketCheck, FolderKanban } from 'lucide-react';
import type { ResourceMember } from '@/modules/resources/types';
import { StatCard } from '@/shared/components/common/StatCard';

interface ResourceStatsCardsProps {
  resources: ResourceMember[];
}

export function ResourceStatsCards({ resources = [] }: ResourceStatsCardsProps) {
  const totalResources = resources.length;
  const totalIdle = resources.filter(r => r.isIdle).length;
  const totalInProject = resources.filter(r => r.activeProjectCount > 0).length;
  const totalInSupport = resources.filter(r => r.activeSupportCount > 0).length;
  const totalBusy = resources.filter(r => !r.isIdle).length;

  const totalActiveProjects = resources.reduce((sum, r) => sum + r.activeProjectCount, 0);
  const totalActiveSupports = resources.reduce((sum, r) => sum + r.activeSupportCount, 0);

  const utilizationRate = totalResources > 0 ? Math.round((totalBusy / totalResources) * 100) : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        label="Total Members"
        value={totalResources}
        subtitle="Registered in system"
        icon={Users}
        tone="primary"
        variant="surface"
      />

      <StatCard
        label="Idle Members (Available)"
        value={totalIdle}
        subtitle="Ready for new project allocation"
        icon={CheckCircle2}
        tone="emerald"
        variant="surface"
        accentStrip="right"
      />

      <StatCard
        label="Assigned Members (Busy)"
        value={totalBusy}
        subtitle={
          <div className="flex items-center gap-2">
            <span>{totalInProject} in Projects</span>
            <span>•</span>
            <span>{totalInSupport} in Supports</span>
          </div>
        }
        icon={AlertCircle}
        tone="amber"
        variant="surface"
        accentStrip="right"
      />

      <StatCard
        label="Team Utilization Rate"
        value={`${utilizationRate}%`}
        unit={`(${totalBusy}/${totalResources})`}
        subtitle={
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1">
              <FolderKanban className="w-3 h-3 text-primary" /> {totalActiveProjects} Active PRJ
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <TicketCheck className="w-3 h-3 text-purple-600" /> {totalActiveSupports} Active SUP
            </span>
          </div>
        }
        icon={TicketCheck}
        tone="purple"
        variant="surface"
      />
    </div>
  );
}
