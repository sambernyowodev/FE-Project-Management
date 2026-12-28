import { Sparkles, Ticket } from 'lucide-react';
import {
  HUM_CASE_TYPE_SUGGESTIONS,
  HUM_RESPONSE_METHODS,
  MOANA_ACTIVITY_CATEGORIES,
  MOANA_FEATURE_SUGGESTIONS,
  MOANA_MORNING_CHECK_PRESET,
  ROOT_CAUSE_SUGGESTIONS,
  SLA_STATUS_OPTIONS,
  WFC_ACTIVITY_CATEGORIES,
  WFC_REQUEST_TYPES,
} from '@/modules/support/constants';
import type { SupportTicketFormState } from '@/modules/support/types';
import { getNowDateTimeInput } from '@/modules/support/utils';
import { CreatableCombobox, SeveritySlaPicker } from './FormControls';

interface CategoryFieldsSectionProps {
  formData: SupportTicketFormState;
  onPatch: (patch: Partial<SupportTicketFormState>) => void;
}

export function WfcFieldsSection({ formData, onPatch }: Readonly<CategoryFieldsSectionProps>) {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="activityCategory" className="text-sm font-semibold text-on-background">
            Category
          </label>
          <select
            id="activityCategory"
            value={formData.activityCategory}
            onChange={(e) => onPatch({ activityCategory: e.target.value })}
            className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
          >
            <option value="">-- Pilih Category --</option>
            {WFC_ACTIVITY_CATEGORIES.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="requestType" className="text-sm font-semibold text-on-background">
            Request Type
          </label>
          <select
            id="requestType"
            value={formData.requestType}
            onChange={(e) => onPatch({ requestType: e.target.value })}
            className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
          >
            <option value="">-- Pilih Request Type --</option>
            {WFC_REQUEST_TYPES.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SeveritySlaPicker
          value={formData.severity}
          onChange={(severity) => onPatch({ severity })}
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="slaStatus" className="text-sm font-semibold text-on-background">
            Status SLA
          </label>
          <select
            id="slaStatus"
            value={formData.slaStatus}
            onChange={(e) => onPatch({ slaStatus: e.target.value })}
            className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
          >
            <option value="">-- Pilih Status SLA --</option>
            {SLA_STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CreatableCombobox
          id="rootCause"
          label="Root Cause"
          value={formData.rootCause}
          onChange={(rootCause) => onPatch({ rootCause })}
          suggestions={ROOT_CAUSE_SUGGESTIONS}
          placeholder="e.g. Misconfiguration"
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="picClient" className="text-sm font-semibold text-on-background">
            Reported / Requested by (PIC Client)
          </label>
          <input
            id="picClient"
            name="picClient"
            type="text"
            value={formData.picClient}
            onChange={(e) => onPatch({ picClient: e.target.value })}
            placeholder="e.g. Grup Komunikasi / Nama Requester"
            className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
          />
        </div>
      </div>
    </div>
  );
}

export function MoanaFieldsSection({ formData, onPatch }: Readonly<CategoryFieldsSectionProps>) {
  const applyMorningCheckPreset = () => {
    const now = getNowDateTimeInput();
    const today = now.slice(0, 10);
    onPatch({
      ...MOANA_MORNING_CHECK_PRESET,
      reportedAt: formData.reportedAt || now,
      responseAt: formData.responseAt || now,
      resolvedAt: formData.resolvedAt || now,
      startDate: formData.startDate || today,
      endDate: formData.endDate || today,
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-500/25 bg-blue-500/5 px-4 py-3">
        <div className="text-xs text-blue-900 dark:text-blue-200">
          <p className="font-bold">Template Cepat Harian</p>
          <p className="text-blue-700/80 dark:text-blue-300/80">
            Isi otomatis Monitoring Pagi (Availability Check, Low, 1 Jam).
          </p>
        </div>
        <button
          type="button"
          onClick={applyMorningCheckPreset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition-colors cursor-pointer shadow-xs"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Isi Cepat: Morning Check</span>
        </button>
      </div>

      <CreatableCombobox
        id="featureModule"
        label="Feature"
        value={formData.featureModule}
        onChange={(featureModule) => onPatch({ featureModule })}
        suggestions={MOANA_FEATURE_SUGGESTIONS}
        placeholder="e.g. Leader Dashboard, Attendance, Leave"
        helperText="Klik chip di bawah untuk menambahkan beberapa feature sekaligus."
        showQuickChips
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="activityCategory" className="text-sm font-semibold text-on-background">
            Category
          </label>
          <select
            id="activityCategory"
            value={formData.activityCategory}
            onChange={(e) => onPatch({ activityCategory: e.target.value })}
            className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
          >
            <option value="">-- Pilih Category --</option>
            {MOANA_ACTIVITY_CATEGORIES.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="slaStatus" className="text-sm font-semibold text-on-background">
            Status SLA
          </label>
          <select
            id="slaStatus"
            value={formData.slaStatus}
            onChange={(e) => onPatch({ slaStatus: e.target.value })}
            className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
          >
            <option value="">-- Pilih Status SLA --</option>
            {SLA_STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SeveritySlaPicker
          value={formData.severity}
          onChange={(severity) => onPatch({ severity })}
        />

        <CreatableCombobox
          id="rootCause"
          label="Root Cause"
          value={formData.rootCause}
          onChange={(rootCause) => onPatch({ rootCause })}
          suggestions={ROOT_CAUSE_SUGGESTIONS}
          placeholder="e.g. Configuration, End-user Network"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="picClient" className="text-sm font-semibold text-on-background">
          Reported / Requested by (PIC Client)
        </label>
        <input
          id="picClient"
          name="picClient"
          type="text"
          value={formData.picClient}
          onChange={(e) => onPatch({ picClient: e.target.value })}
          placeholder="e.g. Grup Komunikasi / None"
          className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
        />
      </div>
    </div>
  );
}

export function HumFieldsSection({ formData, onPatch }: Readonly<CategoryFieldsSectionProps>) {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CreatableCombobox
          id="caseType"
          label="Case Type"
          value={formData.caseType}
          onChange={(caseType) =>
            onPatch({
              caseType,
              issueTitle: formData.issueTitle || caseType,
            })
          }
          suggestions={HUM_CASE_TYPE_SUGGESTIONS}
          placeholder="e.g. HK Tablespace usage"
          required
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="refNumber" className="text-sm font-semibold text-on-background">
            Ref # / Severity
          </label>
          <input
            id="refNumber"
            name="refNumber"
            type="text"
            value={formData.refNumber}
            onChange={(e) => onPatch({ refNumber: e.target.value, severity: e.target.value })}
            placeholder="e.g. High / Medium / Low / Nomor Ref"
            className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="requesterInitial" className="text-sm font-semibold text-on-background">
            Initial (Req/Cons)
          </label>
          <input
            id="requesterInitial"
            name="requesterInitial"
            type="text"
            value={formData.requesterInitial}
            onChange={(e) => onPatch({ requesterInitial: e.target.value })}
            placeholder="e.g. ABC / REQ"
            className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="picClient" className="text-sm font-semibold text-on-background">
            Client PIC
          </label>
          <input
            id="picClient"
            name="picClient"
            type="text"
            value={formData.picClient}
            onChange={(e) => onPatch({ picClient: e.target.value })}
            placeholder="Nama PIC Client (free text)"
            className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="responseMethod" className="text-sm font-semibold text-on-background">
            Response Method
          </label>
          <select
            id="responseMethod"
            value={formData.responseMethod}
            onChange={(e) => onPatch({ responseMethod: e.target.value })}
            className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
          >
            <option value="">-- Pilih Method --</option>
            {HUM_RESPONSE_METHODS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

interface IssueContentCardProps {
  formData: SupportTicketFormState;
  onPatch: (patch: Partial<SupportTicketFormState>) => void;
}

export function IssueContentCard({ formData, onPatch }: Readonly<IssueContentCardProps>) {
  const isHum = formData.supportCategory === 'HUM';

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-5">
      <h2 className="text-lg font-bold text-on-background border-b border-outline-variant pb-3 flex items-center gap-2">
        <Ticket className="w-5 h-5 text-primary" />
        <span>{isHum ? 'Case Summary & Solution' : 'Issue / Task & Solution / RCA'}</span>
      </h2>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="issueTitle" className="text-sm font-semibold text-on-background">
          {isHum ? 'Judul Ringkas Case *' : 'Judul Kendala / Task *'}
        </label>
        <input
          id="issueTitle"
          name="issueTitle"
          type="text"
          required
          value={formData.issueTitle}
          onChange={(e) => onPatch({ issueTitle: e.target.value })}
          placeholder={
            isHum
              ? 'e.g. HK Tablespace usage'
              : 'e.g. Error 500 saat melakukan approval cuti'
          }
          className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="issueDescription" className="text-sm font-semibold text-on-background">
          {isHum ? 'Case Summary & Description' : 'Issue / Task Description'}
        </label>
        <textarea
          id="issueDescription"
          name="issueDescription"
          rows={4}
          value={formData.issueDescription}
          onChange={(e) => onPatch({ issueDescription: e.target.value })}
          placeholder="Jelaskan detail kendala, kronologi, atau task yang dikerjakan..."
          className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background resize-y"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="notes" className="text-sm font-semibold text-on-background">
          {isHum ? 'Case Solution Description' : 'Remark / Solution / RCA / Task Description'}
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={4}
          value={formData.notes}
          onChange={(e) => onPatch({ notes: e.target.value })}
          placeholder="Tulis solusi, langkah penyelesaian, atau hasil analisa RCA..."
          className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background resize-y"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="folderAttachment" className="text-sm font-semibold text-on-background">
          Folder Attachment
        </label>
        <input
          id="folderAttachment"
          name="folderAttachment"
          type="text"
          value={formData.folderAttachment}
          onChange={(e) => onPatch({ folderAttachment: e.target.value })}
          placeholder="e.g. Link Google Drive / Sharepoint (opsional)"
          className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
        />
      </div>
    </div>
  );
}
