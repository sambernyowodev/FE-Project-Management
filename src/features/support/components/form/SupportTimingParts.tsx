import { Clock, Copy, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { SupportTicketFormState } from '@/modules/support/types';
import { evaluateSlaStatus, getNowDateTimeInput, getTodayDateInput } from '@/modules/support/utils';
import { cn } from '@/shared/lib/utils';

interface SupportTimingPartsProps {
  formData: SupportTicketFormState;
  onPatch: (patch: Partial<SupportTicketFormState>) => void;
}

export function SupportTimingParts({ formData, onPatch }: Readonly<SupportTimingPartsProps>) {
  const category = formData.supportCategory;

  if (category === 'MOANA') {
    const slaEval = evaluateSlaStatus({
      severity: formData.severity,
      reportedAt: formData.reportedAt,
      responseAt: formData.responseAt,
      resolvedAt: formData.resolvedAt,
    });

    const handleReportedChange = (val: string) => {
      onPatch({
        reportedAt: val,
        startDate: val ? val.slice(0, 10) : '',
      });
    };

    const handleResolvedChange = (val: string) => {
      onPatch({
        resolvedAt: val,
        endDate: val ? val.slice(0, 10) : '',
      });
    };

    return (
      <div className="flex flex-col gap-4 rounded-xl border border-outline-variant/70 bg-surface-container-low/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-secondary flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-primary" />
            <span>Waktu Penanganan (Date &amp; Time)</span>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleReportedChange(getNowDateTimeInput())}
              className="px-2.5 py-1 rounded-md border border-outline-variant bg-surface text-[11px] font-semibold text-secondary hover:text-primary hover:border-primary/40 transition-colors cursor-pointer"
            >
              Set Sekarang
            </button>
            {formData.reportedAt && (
              <button
                type="button"
                onClick={() =>
                  onPatch({
                    responseAt: formData.reportedAt,
                    resolvedAt: formData.reportedAt,
                    endDate: formData.reportedAt.slice(0, 10),
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-outline-variant bg-surface text-[11px] font-semibold text-secondary hover:text-primary hover:border-primary/40 transition-colors cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Samakan dgn Reported</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="reportedAt" className="text-sm font-semibold text-on-background">
              Reported Date (Time)
            </label>
            <input
              id="reportedAt"
              name="reportedAt"
              type="datetime-local"
              value={formData.reportedAt}
              onChange={(e) => handleReportedChange(e.target.value)}
              className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="responseAt" className="text-sm font-semibold text-on-background">
              Response Date (Time)
            </label>
            <input
              id="responseAt"
              name="responseAt"
              type="datetime-local"
              value={formData.responseAt}
              min={formData.reportedAt || undefined}
              onChange={(e) => onPatch({ responseAt: e.target.value })}
              className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="resolvedAt" className="text-sm font-semibold text-on-background">
              Fixing &amp; Resolution Date
            </label>
            <input
              id="resolvedAt"
              name="resolvedAt"
              type="datetime-local"
              value={formData.resolvedAt}
              min={formData.reportedAt || undefined}
              onChange={(e) => handleResolvedChange(e.target.value)}
              className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
            />
          </div>
        </div>

        {slaEval.recommendedStatus && (
          <div
            className={cn(
              'flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs',
              slaEval.recommendedStatus === 'Achieved'
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/25 text-rose-800 dark:text-rose-300'
            )}
          >
            <div className="flex items-center gap-2">
              {slaEval.recommendedStatus === 'Achieved' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>
                Rekomendasi SLA: <strong>{slaEval.recommendedStatus}</strong> — {slaEval.summary}
              </span>
            </div>
            {formData.slaStatus !== slaEval.recommendedStatus && (
              <button
                type="button"
                onClick={() => onPatch({ slaStatus: slaEval.recommendedStatus || '' })}
                className="px-2.5 py-1 rounded bg-surface border border-current/20 text-[11px] font-bold hover:opacity-80 transition-opacity cursor-pointer"
              >
                Terapkan Status
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  if (category === 'WFC') {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-outline-variant/70 bg-surface-container-low/40 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-secondary flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-primary" />
            <span>Jadwal &amp; Tanggal SLA</span>
          </span>
          <button
            type="button"
            onClick={() => {
              const today = getTodayDateInput();
              onPatch({
                startDate: today,
                reportedAt: today,
                responseAt: today,
                endDate: today,
                resolvedAt: today,
              });
            }}
            className="px-2.5 py-1 rounded-md border border-outline-variant bg-surface text-[11px] font-semibold text-secondary hover:text-primary hover:border-primary/40 transition-colors cursor-pointer"
          >
            Isi Hari Ini
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="startDate" className="text-sm font-semibold text-on-background">
              Report Date
            </label>
            <input
              id="startDate"
              name="startDate"
              type="date"
              value={formData.startDate}
              onChange={(e) => onPatch({ startDate: e.target.value, reportedAt: e.target.value })}
              className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="responseDate" className="text-sm font-semibold text-on-background">
              Response Date
            </label>
            <input
              id="responseDate"
              name="responseDate"
              type="date"
              value={formData.responseAt ? formData.responseAt.slice(0, 10) : ''}
              min={formData.startDate || undefined}
              onChange={(e) => onPatch({ responseAt: e.target.value })}
              className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="endDate" className="text-sm font-semibold text-on-background">
              Resolution &amp; Fixing Date
            </label>
            <input
              id="endDate"
              name="endDate"
              type="date"
              value={formData.endDate}
              min={formData.startDate || undefined}
              onChange={(e) => onPatch({ endDate: e.target.value, resolvedAt: e.target.value })}
              className="w-full px-3 py-2 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="startDate" className="text-sm font-semibold text-on-background">
          Start Date
        </label>
        <input
          id="startDate"
          name="startDate"
          type="date"
          value={formData.startDate}
          onChange={(e) => onPatch({ startDate: e.target.value })}
          className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="endDate" className="text-sm font-semibold text-on-background">
          End Date
        </label>
        <input
          id="endDate"
          name="endDate"
          type="date"
          value={formData.endDate}
          min={formData.startDate || undefined}
          onChange={(e) => onPatch({ endDate: e.target.value })}
          className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
        />
      </div>
    </div>
  );
}
