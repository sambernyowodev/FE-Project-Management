import XLSX from 'xlsx-js-style';
import {
  HUM_CASE_TYPE_SUGGESTIONS,
  HUM_RESPONSE_METHODS,
  MOANA_ACTIVITY_CATEGORIES,
  ROOT_CAUSE_SUGGESTIONS,
  SLA_RULES,
  SLA_STATUS_OPTIONS,
  WFC_ACTIVITY_CATEGORIES,
  WFC_REQUEST_TYPES,
} from '../constants';
import type { SupportTicket } from '../types';
import {
  formatExcelDateMDY,
  formatExcelDateShort,
  formatExcelDateTime,
  mapHumStatusToTicketStatus,
  mapTicketStatusToHumStatus,
  normalizeSupportCategory,
  parseHoursValue,
  toDateInputValue,
  toIsoTimestampOrNull,
} from '../utils';
import { SupportTicketStatus } from '@/shared/constants/enums';

export type ImportableSupportCategory = 'WFC' | 'MOANA' | 'HUM';

export interface ParsedSupportImportRow {
  rowKey: string;
  rowIndex: number;
  category: ImportableSupportCategory;
  ticketCode: string;
  appName: string;
  poNumber: string;
  picNames: string[];
  picClient: string;
  issueTitle: string;
  issueDescription: string;
  notes: string;
  status: string;
  hoursSpent: number;
  startDate: string;
  endDate: string;
  reportedAt: string | null;
  responseAt: string | null;
  resolvedAt: string | null;
  severity: string;
  activityCategory: string;
  requestType: string;
  rootCause: string;
  slaStatus: string;
  featureModule: string;
  caseType: string;
  refNumber: string;
  requesterInitial: string;
  responseMethod: string;
  isDuplicate: boolean;
  existingTicketId?: string;
  errors: string[];
}

export interface SupportImportReferenceData {
  apps: Array<{ id: string; name: string }>;
  pos: Array<{ id: string; poNumber?: string | null; poName?: string | null }>;
  members: Array<{ id: string; fullName: string; email?: string | null }>;
}

const TEMPLATE_HEADER_STYLE = {
  fill: { fgColor: { rgb: '1E3A8A' } },
  font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 10 },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: {
    top: { style: 'thin', color: { rgb: '1E293B' } },
    bottom: { style: 'thin', color: { rgb: '1E293B' } },
    left: { style: 'thin', color: { rgb: '1E293B' } },
    right: { style: 'thin', color: { rgb: '1E293B' } },
  },
};

function getPicNamesString(ticket: SupportTicket): string {
  const assignees = ticket.assignees || [];
  return assignees
    .map((a) => a.user?.fullName?.trim() || '')
    .filter((name) => name.length > 0)
    .join(', ');
}

function styleHeaderRow(sheet: XLSX.WorkSheet, colCount: number) {
  for (let c = 0; c < colCount; c++) {
    const ref = XLSX.utils.encode_cell({ r: 0, c });
    if (sheet[ref]) {
      sheet[ref].s = TEMPLATE_HEADER_STYLE;
    }
  }
}

function buildWfcTemplateRows(tickets: SupportTicket[]): (string | number)[][] {
  const headers = [
    'Ticket Code (Opsional - untuk Update)',
    'PO Number',
    'Status',
    'Report Date',
    'Response Date',
    'Resolution & Fixing Date',
    'Severity',
    'Hour(s)',
    'PIC',
    'Category',
    'Request Type',
    'Root Cause',
    'Status SLA',
    'App / Modul',
    'Reported / Requested by',
    'Issue/Task Description',
    'Remark / Solution / RCA / Task Description',
  ];

  const rows: (string | number)[][] =
    tickets.length > 0
      ? tickets.map((t) => [
          t.ticketCode || '',
          t.poNumber || '',
          t.status || SupportTicketStatus.OPEN,
          toDateInputValue(t.reportedAt || t.startDate),
          toDateInputValue(t.responseAt),
          toDateInputValue(t.resolvedAt || t.endDate),
          t.severity || '',
          Number(t.hoursSpent || 0),
          getPicNamesString(t),
          t.activityCategory || '',
          t.requestType || '',
          t.rootCause || '',
          t.slaStatus || '',
          t.application?.name || t.projectName || '',
          t.picClient || '',
          t.issueTitle || t.issueDescription || '',
          t.notes || '',
        ])
      : [
          [
            '',
            '',
            'CLOSED',
            formatExcelDateShort(new Date().toISOString()),
            formatExcelDateShort(new Date().toISOString()),
            formatExcelDateShort(new Date().toISOString()),
            'Medium',
            1,
            '',
            WFC_ACTIVITY_CATEGORIES[0],
            WFC_REQUEST_TYPES[0],
            ROOT_CAUSE_SUGGESTIONS[0],
            'Achieved',
            'EDPL',
            'Grup Komunikasi',
            'Contoh deskripsi issue WFC',
            'Contoh solusi / RCA',
          ],
        ];

  return [headers, ...rows];
}

function buildMoanaTemplateRows(tickets: SupportTicket[]): (string | number)[][] {
  const headers = [
    'Ticket Code (Opsional - untuk Update)',
    'PO Number',
    'Status',
    'Reported Date (Date Time)',
    'Response Date (Date Time)',
    'Fixing & Resolution Date (Date Time)',
    'PIC',
    'Hour (Numeric)',
    'App / Modul',
    'Feature',
    'Category',
    'Root Cause',
    'Severity',
    'Reported / Requested by',
    'Issue/Task Description',
    'Remark / Solution / RCA / Task Description',
    'Status SLA',
  ];

  const rows: (string | number)[][] =
    tickets.length > 0
      ? tickets.map((t) => [
          t.ticketCode || '',
          t.poNumber || '',
          t.status || SupportTicketStatus.OPEN,
          formatExcelDateTime(t.reportedAt || t.startDate),
          formatExcelDateTime(t.responseAt),
          formatExcelDateTime(t.resolvedAt || t.endDate),
          getPicNamesString(t),
          Number(t.hoursSpent || 0),
          t.application?.name || t.projectName || '',
          t.featureModule || '',
          t.activityCategory || '',
          t.rootCause || '',
          t.severity || '',
          t.picClient || '',
          t.issueTitle || t.issueDescription || '',
          t.notes || '',
          t.slaStatus || '',
        ])
      : [
          [
            '',
            '',
            'CLOSED',
            formatExcelDateTime(new Date().toISOString()),
            formatExcelDateTime(new Date().toISOString()),
            formatExcelDateTime(new Date().toISOString()),
            '',
            1,
            'Moana',
            'Homepage, Attendance',
            MOANA_ACTIVITY_CATEGORIES[3],
            'None',
            'Low',
            'None',
            'Moana Morning Check',
            '',
            'Closed',
          ],
        ];

  return [headers, ...rows];
}

function buildHumTemplateRows(tickets: SupportTicket[]): (string | number)[][] {
  const headers = [
    'Ticket Code (Opsional - untuk Update)',
    'PO Number',
    'App / Modul',
    'Case Type',
    'ref #',
    'Initial (Req/Cons)',
    'Case Summary & Description',
    'Case Solution Description',
    'Start Date',
    'End Date',
    'Response Method',
    'Status',
    'Hours',
    'PIC',
  ];

  const rows: (string | number)[][] =
    tickets.length > 0
      ? tickets.map((t) => [
          t.ticketCode || '',
          t.poNumber || '',
          t.application?.name || t.projectName || '',
          t.caseType || t.issueTitle || '',
          t.refNumber || t.severity || '',
          t.requesterInitial || t.picClient || '',
          t.issueDescription || t.issueTitle || '',
          t.notes || '',
          formatExcelDateMDY(t.startDate || t.reportedAt),
          formatExcelDateMDY(t.endDate || t.resolvedAt),
          t.responseMethod || 'Remote',
          mapTicketStatusToHumStatus(t.status),
          Number(t.hoursSpent || 0),
          getPicNamesString(t),
        ])
      : [
          [
            '',
            '',
            '',
            HUM_CASE_TYPE_SUGGESTIONS[0],
            'High',
            'REQ',
            'Contoh ringkasan case HUM',
            'Contoh solusi case HUM',
            formatExcelDateMDY(new Date().toISOString()),
            formatExcelDateMDY(new Date().toISOString()),
            'Remote',
            'Open',
            2,
            '',
          ],
        ];

  return [headers, ...rows];
}

function buildReferenceSheet(
  category: ImportableSupportCategory,
  ref: SupportImportReferenceData
): XLSX.WorkSheet {
  const categoryNotes: string[] = [];
  if (category === 'WFC') {
    categoryNotes.push(
      `Category Valid: ${WFC_ACTIVITY_CATEGORIES.join(' | ')}`,
      `Request Type Valid: ${WFC_REQUEST_TYPES.join(' | ')}`
    );
  } else if (category === 'MOANA') {
    categoryNotes.push(`Category Valid: ${MOANA_ACTIVITY_CATEGORIES.join(' | ')}`);
  } else {
    categoryNotes.push(`Response Method Valid: ${HUM_RESPONSE_METHODS.join(' | ')}`);
  }

  const rows: (string | number)[][] = [
    ['Komponen', 'Nilai Valid / Keterangan'],
    ['Ticket Code', 'Kosongkan untuk tiket baru. Isi Ticket Code existing (mis. SUP-2026-0001) untuk update data tiket.'],
    ['Status', Object.values(SupportTicketStatus).join(' | ')],
    ['Severity', SLA_RULES.map((r) => r.severity).join(' | ')],
    ['Status SLA', SLA_STATUS_OPTIONS.join(' | ')],
    ['Root Cause', ROOT_CAUSE_SUGGESTIONS.join(' | ')],
    ['PIC (Member)', 'Pisahkan dengan koma jika lebih dari 1 member (contoh: Resky, Dandi).'],
    ...categoryNotes.map((note) => ['Khusus ' + category, note]),
    ['Daftar Aplikasi (DB)', ref.apps.map((a) => a.name).join(', ')],
    ['Daftar PO Number (DB)', ref.pos.map((p) => p.poNumber || '').filter(Boolean).join(', ')],
    ['Daftar Member (DB)', ref.members.map((m) => m.fullName).join(', ')],
  ];

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  styleHeaderRow(sheet, 2);
  sheet['!cols'] = [{ wch: 24 }, { wch: 90 }];
  return sheet;
}

export function downloadSupportImportTemplate(
  category: ImportableSupportCategory,
  existingTickets: SupportTicket[],
  reference: SupportImportReferenceData
): string {
  const workbook = XLSX.utils.book_new();
  const filtered = existingTickets.filter(
    (t) => normalizeSupportCategory(t.supportCategory) === category
  );

  let aoa: (string | number)[][];
  if (category === 'WFC') {
    aoa = buildWfcTemplateRows(filtered);
  } else if (category === 'MOANA') {
    aoa = buildMoanaTemplateRows(filtered);
  } else {
    aoa = buildHumTemplateRows(filtered);
  }

  const templateSheet = XLSX.utils.aoa_to_sheet(aoa);
  styleHeaderRow(templateSheet, aoa[0].length);
  templateSheet['!cols'] = aoa[0].map((header) => ({
    wch: String(header).length > 26 ? 34 : 20,
  }));

  XLSX.utils.book_append_sheet(workbook, templateSheet, `Template ${category}`);
  XLSX.utils.book_append_sheet(
    workbook,
    buildReferenceSheet(category, reference),
    'Petunjuk & Referensi'
  );

  const dateStamp = new Date().toISOString().split('T')[0];
  const filename = `Template_Import_Support_${category}_${dateStamp}.xlsx`;
  XLSX.writeFile(workbook, filename);
  return filename;
}

function normalizeHeaderKey(key: string): string {
  return key.toLowerCase().replaceAll(/\s+/g, ' ').trim();
}

function readCell(row: Record<string, unknown>, candidates: string[]): unknown {
  const entries = Object.entries(row);
  for (const candidate of candidates) {
    const target = normalizeHeaderKey(candidate);
    const match = entries.find(([key]) => normalizeHeaderKey(key) === target);
    if (match && match[1] !== undefined && match[1] !== null && String(match[1]).trim() !== '') {
      return match[1];
    }
  }
  return '';
}

function readText(row: Record<string, unknown>, candidates: string[]): string {
  const raw = readCell(row, candidates);
  if (raw instanceof Date) return raw.toISOString();
  return String(raw ?? '').trim();
}

function parseDateOrDateTime(raw: unknown, withTime: boolean): string {
  if (!raw) return '';
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return withTime ? raw.toISOString() : toDateInputValue(raw.toISOString());
  }
  const str = String(raw).trim();
  if (!str) return '';
  return withTime ? (toIsoTimestampOrNull(str) || '') : toDateInputValue(str);
}

function normalizeTicketStatusInput(raw: string, category: ImportableSupportCategory): string {
  const trimmed = raw.trim();
  if (!trimmed) return SupportTicketStatus.OPEN;
  if (category === 'HUM' && (trimmed.toLowerCase() === 'open' || trimmed.toLowerCase() === 'closed')) {
    return mapHumStatusToTicketStatus(trimmed.toLowerCase() === 'closed' ? 'Closed' : 'Open');
  }
  const upper = trimmed.toUpperCase();
  if (upper === 'DONE' || upper === 'CLOSED' || upper === 'CLOSE') {
    return SupportTicketStatus.CLOSED;
  }
  const validValues = Object.values(SupportTicketStatus) as string[];
  return validValues.includes(upper) ? upper : SupportTicketStatus.OPEN;
}

function buildParsedRow(
  rawRow: Record<string, unknown>,
  idx: number,
  category: ImportableSupportCategory,
  existingByCode: Map<string, SupportTicket>
): ParsedSupportImportRow {
  const isMoana = category === 'MOANA';
  const isHum = category === 'HUM';

  const ticketCode = readText(rawRow, [
    'Ticket Code (Opsional - untuk Update)',
    'Ticket Code',
    'Kode Tiket',
  ]);
  const poNumber = readText(rawRow, ['PO Number', 'PO']);
  const appName = readText(rawRow, ['App / Modul', 'Nama Aplikasi', 'Application']);
  const picRaw = readText(rawRow, ['PIC', 'PIC (Assigned)', 'Assigned Member']);
  const picNames = picRaw
    .split(',')
    .map((n) => n.trim())
    .filter((n) => n.length > 0);

  const reportedRaw = readCell(rawRow, [
    'Reported Date (Date Time)',
    'Report Date',
    'Start Date',
  ]);
  const responseRaw = readCell(rawRow, [
    'Response Date (Date Time)',
    'Response Date',
  ]);
  const resolvedRaw = readCell(rawRow, [
    'Fixing & Resolution Date (Date Time)',
    'Resolution & Fixing Date',
    'resolution & fixing date',
    'End Date',
  ]);

  const reportedVal = parseDateOrDateTime(reportedRaw, isMoana);
  const responseVal = parseDateOrDateTime(responseRaw, isMoana);
  const resolvedVal = parseDateOrDateTime(resolvedRaw, isMoana);

  const startDate = toDateInputValue(reportedVal);
  const endDate = toDateInputValue(resolvedVal);

  const caseType = isHum ? readText(rawRow, ['Case Type']) : '';
  const refNumber = isHum ? readText(rawRow, ['ref #', 'Ref #']) : '';
  const requesterInitial = isHum ? readText(rawRow, ['Initial (Req/Cons)', 'Initial']) : '';
  const responseMethod = isHum ? readText(rawRow, ['Response Method']) : '';

  const issueText = readText(rawRow, [
    'Case Summary & Description',
    'Issue/Task Description',
    'Issue Title',
  ]);
  const notes = readText(rawRow, [
    'Case Solution Description',
    'Remark / Solution / RCA / Task Description',
    'Notes',
  ]);
  const severity = readText(rawRow, ['Severity']) || (isHum ? refNumber : '');
  const activityCategory = readText(rawRow, ['Category']);
  const requestType = category === 'WFC' ? readText(rawRow, ['Request Type']) : '';
  const rootCause = readText(rawRow, ['Root Cause']);
  const slaStatus = readText(rawRow, ['Status SLA']);
  const featureModule = isMoana ? readText(rawRow, ['Feature']) : '';
  const picClient = readText(rawRow, ['Reported / Requested by', 'Client PIC']) || requesterInitial;
  const rawStatus = readText(rawRow, ['Status']);
  const status = normalizeTicketStatusInput(rawStatus, category);
  const hoursSpent = parseHoursValue(
    String(readCell(rawRow, ['Hour(s)', 'Hour (Numeric)', 'Hours']))
  );

  const issueTitle = (isHum && caseType ? caseType : issueText.split('\n')[0]).trim();
  const errors: string[] = [];
  if (!issueTitle) {
    errors.push(
      isHum
        ? 'Case Type atau Case Summary wajib diisi'
        : 'Issue/Task Description wajib diisi'
    );
  }
  if (startDate && endDate && startDate > endDate) {
    errors.push('Tanggal selesai lebih kecil dari tanggal mulai');
  }

  const matched = ticketCode ? existingByCode.get(ticketCode.toLowerCase()) : undefined;

  return {
    rowKey: `import-${category}-${idx + 2}-${ticketCode || issueTitle.slice(0, 12)}`,
    rowIndex: idx + 2,
    category,
    ticketCode,
    appName,
    poNumber,
    picNames,
    picClient,
    issueTitle: issueTitle.slice(0, 150),
    issueDescription: issueText,
    notes,
    status,
    hoursSpent,
    startDate,
    endDate,
    reportedAt: isHum ? null : toIsoTimestampOrNull(reportedVal || startDate),
    responseAt: isHum ? null : toIsoTimestampOrNull(responseVal),
    resolvedAt: isHum ? null : toIsoTimestampOrNull(resolvedVal || endDate),
    severity,
    activityCategory,
    requestType,
    rootCause,
    slaStatus,
    featureModule,
    caseType,
    refNumber,
    requesterInitial,
    responseMethod,
    isDuplicate: Boolean(matched),
    existingTicketId: matched?.id,
    errors,
  };
}

export function parseSupportImportExcel(
  file: File,
  category: ImportableSupportCategory,
  existingTickets: SupportTicket[]
): Promise<ParsedSupportImportRow[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const buffer = e.target?.result as ArrayBuffer;
        const workbook = XLSX.read(new Uint8Array(buffer), {
          type: 'array',
          cellDates: true,
        });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
          defval: '',
        });

        const existingByCode = new Map<string, SupportTicket>();
        for (const t of existingTickets) {
          if (t.ticketCode) {
            existingByCode.set(t.ticketCode.trim().toLowerCase(), t);
          }
        }

        const parsed = rawRows
          .map((row, idx) => buildParsedRow(row, idx, category, existingByCode))
          .filter((row) => row.issueTitle || row.issueDescription || row.ticketCode);

        resolve(parsed);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Gagal membaca file Excel'));
      }
    };

    reader.onerror = () => reject(new Error('Gagal membaca file'));
    reader.readAsArrayBuffer(file);
  });
}
