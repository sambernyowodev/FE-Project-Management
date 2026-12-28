import XLSX from 'xlsx-js-style';
import { SLA_RULES } from '../constants';
import type { SupportCategory, SupportTicket } from '../types';
import {
  formatExcelDateMDY,
  formatExcelDateShort,
  formatExcelDateTime,
  mapTicketStatusToHumStatus,
  normalizeSupportCategory,
} from '../utils';

export type SupportExcelExportMode = 'WFC' | 'MOANA' | 'HUM' | 'ALL';

const RED_HEADER_STYLE = {
  fill: { fgColor: { rgb: 'CC0000' } },
  font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 10 },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: {
    top: { style: 'thin', color: { rgb: '7F1D1D' } },
    bottom: { style: 'thin', color: { rgb: '7F1D1D' } },
    left: { style: 'thin', color: { rgb: '7F1D1D' } },
    right: { style: 'thin', color: { rgb: '7F1D1D' } },
  },
};

const GRAY_HEADER_STYLE = {
  fill: { fgColor: { rgb: 'BFBFBF' } },
  font: { color: { rgb: '000000' }, bold: true, sz: 10 },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: {
    top: { style: 'thin', color: { rgb: '6B7280' } },
    bottom: { style: 'thin', color: { rgb: '6B7280' } },
    left: { style: 'thin', color: { rgb: '6B7280' } },
    right: { style: 'thin', color: { rgb: '6B7280' } },
  },
};

const BODY_CELL_STYLE = {
  font: { color: { rgb: '111827' }, sz: 9 },
  alignment: { vertical: 'top', wrapText: true },
  border: {
    top: { style: 'thin', color: { rgb: 'D1D5DB' } },
    bottom: { style: 'thin', color: { rgb: 'D1D5DB' } },
    left: { style: 'thin', color: { rgb: 'D1D5DB' } },
    right: { style: 'thin', color: { rgb: 'D1D5DB' } },
  },
};

const SUMMARY_LABEL_STYLE = {
  fill: { fgColor: { rgb: 'F3F4F6' } },
  font: { color: { rgb: '111827' }, bold: true, sz: 9 },
  alignment: { horizontal: 'right', vertical: 'center' },
  border: {
    top: { style: 'thin', color: { rgb: '9CA3AF' } },
    bottom: { style: 'thin', color: { rgb: '9CA3AF' } },
    left: { style: 'thin', color: { rgb: '9CA3AF' } },
    right: { style: 'thin', color: { rgb: '9CA3AF' } },
  },
};

const SUMMARY_VALUE_STYLE = {
  fill: { fgColor: { rgb: 'F9FAFB' } },
  font: { color: { rgb: '111827' }, bold: true, sz: 9 },
  alignment: { horizontal: 'center', vertical: 'center' },
  border: {
    top: { style: 'thin', color: { rgb: '9CA3AF' } },
    bottom: { style: 'thin', color: { rgb: '9CA3AF' } },
    left: { style: 'thin', color: { rgb: '9CA3AF' } },
    right: { style: 'thin', color: { rgb: '9CA3AF' } },
  },
};

function getPicNames(ticket: SupportTicket): string {
  const assignees = ticket.assignees || [];
  const names = assignees
    .map((a) => a.user?.fullName?.trim() || '')
    .filter((name) => name.length > 0);
  return names.join(', ');
}

function getAppLabel(ticket: SupportTicket): string {
  return ticket.application?.name || ticket.masterProject?.name || ticket.projectName || '';
}

function getIssueText(ticket: SupportTicket): string {
  const title = (ticket.issueTitle || '').trim();
  const desc = (ticket.issueDescription || '').trim();
  if (desc && desc !== title) {
    return title ? `${title}\n${desc}` : desc;
  }
  return title || desc;
}

function applyRowStyles(
  sheet: XLSX.WorkSheet,
  headerRowIdx: number,
  colCount: number,
  totalRows: number,
  headerStyle: Record<string, unknown>
) {
  for (let c = 0; c < colCount; c++) {
    const headerRef = XLSX.utils.encode_cell({ r: headerRowIdx, c });
    if (sheet[headerRef]) {
      sheet[headerRef].s = headerStyle;
    }
    for (let r = headerRowIdx + 1; r < totalRows; r++) {
      const cellRef = XLSX.utils.encode_cell({ r, c });
      if (!sheet[cellRef]) {
        sheet[cellRef] = { t: 's', v: '' };
      }
      sheet[cellRef].s = BODY_CELL_STYLE;
    }
  }
}

function buildSlaReferenceSheet(): XLSX.WorkSheet {
  const rows: (string | number)[][] = [
    ['SEVERITY', 'Description', 'Response Target', 'Resolution Target', 'Fixing Target'],
    ...SLA_RULES.map((rule) => [
      rule.severity,
      rule.description,
      rule.responseTarget,
      rule.resolutionTarget,
      rule.fixingTarget,
    ]),
  ];

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  applyRowStyles(sheet, 0, 5, rows.length, GRAY_HEADER_STYLE);
  sheet['!cols'] = [
    { wch: 14 },
    { wch: 62 },
    { wch: 18 },
    { wch: 18 },
    { wch: 16 },
  ];
  return sheet;
}

function buildWfcSheet(tickets: SupportTicket[]): XLSX.WorkSheet {
  const headers = [
    'No',
    'Report Date',
    'Response Date',
    'resolution & fixing date',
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

  const dataRows: (string | number)[][] = tickets.map((t, index) => [
    index + 1,
    formatExcelDateShort(t.reportedAt || t.startDate),
    formatExcelDateShort(t.responseAt),
    formatExcelDateShort(t.resolvedAt || t.endDate),
    t.severity || '',
    Number(t.hoursSpent || 0),
    getPicNames(t),
    t.activityCategory || '',
    t.requestType || '',
    t.rootCause || '',
    t.slaStatus || '',
    getAppLabel(t),
    t.picClient || '',
    getIssueText(t),
    t.notes || '',
  ]);

  const sumHoursByCategory = (keyword: string): number => {
    const totalHours = tickets
      .filter((t) => (t.activityCategory || '').toLowerCase().includes(keyword))
      .reduce((acc, t) => acc + Number(t.hoursSpent || 0), 0);
    return Number((totalHours / 8).toFixed(3));
  };

  const countBySeverity = (severity: string): number =>
    tickets.filter((t) => (t.severity || '').toLowerCase() === severity.toLowerCase()).length;

  const summaryStartIdx = 1 + dataRows.length + 1;
  const blankRow: (string | number)[] = Array(headers.length).fill('');
  const summaryRows: (string | number)[][] = [
    ['', '', '', 'Total Mandays Troubleshoot/Issue', '', sumHoursByCategory('troubleshoot')],
    ['', '', '', 'Total Mandays Maintenance Platform/Infra', '', sumHoursByCategory('maintenance')],
    ['', '', '', 'Total Mandays Service Request/Minor Change', '', sumHoursByCategory('service request')],
    ['', '', '', 'Critical', '', countBySeverity('Critical')],
    ['', '', '', 'High', '', countBySeverity('High')],
    ['', '', '', 'Medium', '', countBySeverity('Medium')],
    ['', '', '', 'Low', '', countBySeverity('Low')],
  ];

  const aoa = [headers, ...dataRows, blankRow, ...summaryRows];
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  applyRowStyles(sheet, 0, headers.length, 1 + dataRows.length, RED_HEADER_STYLE);

  const merges: XLSX.Range[] = [];
  for (let i = 0; i < summaryRows.length; i++) {
    const r = summaryStartIdx + i;
    merges.push({ s: { r, c: 3 }, e: { r, c: 4 } });
    const labelRef = XLSX.utils.encode_cell({ r, c: 3 });
    const labelEndRef = XLSX.utils.encode_cell({ r, c: 4 });
    const valRef = XLSX.utils.encode_cell({ r, c: 5 });
    if (sheet[labelRef]) sheet[labelRef].s = SUMMARY_LABEL_STYLE;
    sheet[labelEndRef] = sheet[labelEndRef] || { t: 's', v: '' };
    sheet[labelEndRef].s = SUMMARY_LABEL_STYLE;
    if (sheet[valRef]) sheet[valRef].s = SUMMARY_VALUE_STYLE;
  }
  sheet['!merges'] = merges;

  sheet['!cols'] = [
    { wch: 6 },
    { wch: 15 },
    { wch: 15 },
    { wch: 20 },
    { wch: 12 },
    { wch: 10 },
    { wch: 20 },
    { wch: 26 },
    { wch: 18 },
    { wch: 18 },
    { wch: 14 },
    { wch: 20 },
    { wch: 22 },
    { wch: 42 },
    { wch: 44 },
  ];

  return sheet;
}

function buildMoanaSheet(tickets: SupportTicket[]): XLSX.WorkSheet {
  const headers = [
    'No',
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

  const dataRows: (string | number)[][] = tickets.map((t, index) => [
    index + 1,
    formatExcelDateTime(t.reportedAt || t.startDate),
    formatExcelDateTime(t.responseAt),
    formatExcelDateTime(t.resolvedAt || t.endDate),
    getPicNames(t),
    Number(t.hoursSpent || 0),
    getAppLabel(t),
    t.featureModule || '',
    t.activityCategory || '',
    t.rootCause || '',
    t.severity || '',
    t.picClient || '',
    getIssueText(t),
    t.notes || '',
    t.slaStatus || '',
  ]);

  const aoa = [headers, ...dataRows];
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  applyRowStyles(sheet, 0, headers.length, aoa.length, RED_HEADER_STYLE);

  sheet['!cols'] = [
    { wch: 6 },
    { wch: 22 },
    { wch: 22 },
    { wch: 24 },
    { wch: 22 },
    { wch: 12 },
    { wch: 18 },
    { wch: 28 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
    { wch: 22 },
    { wch: 42 },
    { wch: 44 },
    { wch: 14 },
  ];

  return sheet;
}

function buildHumSheet(tickets: SupportTicket[]): XLSX.WorkSheet {
  const headers = [
    'No',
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
  ];

  const dataRows: (string | number)[][] = tickets.map((t, index) => [
    index + 1,
    t.caseType || t.issueTitle || '',
    t.refNumber || t.severity || '',
    t.requesterInitial || t.picClient || '',
    getIssueText(t),
    t.notes || '',
    formatExcelDateMDY(t.startDate || t.reportedAt),
    formatExcelDateMDY(t.endDate || t.resolvedAt),
    t.responseMethod || '',
    mapTicketStatusToHumStatus(t.status),
    Number(t.hoursSpent || 0),
  ]);

  const aoa = [headers, ...dataRows];
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  applyRowStyles(sheet, 0, headers.length, aoa.length, GRAY_HEADER_STYLE);

  sheet['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 12 },
    { wch: 18 },
    { wch: 40 },
    { wch: 40 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 12 },
    { wch: 10 },
  ];

  return sheet;
}

function buildGeneralSheet(tickets: SupportTicket[]): XLSX.WorkSheet {
  const headers = [
    'No',
    'Ticket Code',
    'Application',
    'PO Number',
    'Client PIC',
    'Start Date',
    'End Date',
    'Hours',
    'Mandays',
    'Status',
    'PIC (Assigned)',
    'Issue Title',
    'Issue Description',
    'Notes',
  ];

  const dataRows: (string | number)[][] = tickets.map((t, index) => [
    index + 1,
    t.ticketCode || '',
    getAppLabel(t),
    t.poNumber || '',
    t.picClient || '',
    formatExcelDateShort(t.startDate),
    formatExcelDateShort(t.endDate),
    Number(t.hoursSpent || 0),
    Number(t.mandaysSpent || 0),
    t.status || '',
    getPicNames(t),
    t.issueTitle || '',
    t.issueDescription || '',
    t.notes || '',
  ]);

  const aoa = [headers, ...dataRows];
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  applyRowStyles(sheet, 0, headers.length, aoa.length, GRAY_HEADER_STYLE);

  sheet['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 22 },
    { wch: 20 },
    { wch: 20 },
    { wch: 14 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
    { wch: 22 },
    { wch: 32 },
    { wch: 40 },
    { wch: 36 },
  ];

  return sheet;
}

function filterByCategory(tickets: SupportTicket[], category: SupportCategory): SupportTicket[] {
  return tickets.filter((t) => normalizeSupportCategory(t.supportCategory) === category);
}

export function exportSupportTicketsToExcel(
  tickets: SupportTicket[],
  mode: SupportExcelExportMode
): { filename: string; count: number } {
  const workbook = XLSX.utils.book_new();
  const dateStamp = new Date().toISOString().split('T')[0];

  if (mode === 'WFC') {
    const wfcTickets = filterByCategory(tickets, 'WFC');
    XLSX.utils.book_append_sheet(workbook, buildSlaReferenceSheet(), 'SLA Achieve Severity');
    XLSX.utils.book_append_sheet(workbook, buildWfcSheet(wfcTickets), 'List Support WFC');
    const filename = `Support_WFC_${dateStamp}.xlsx`;
    XLSX.writeFile(workbook, filename);
    return { filename, count: wfcTickets.length };
  }

  if (mode === 'MOANA') {
    const moanaTickets = filterByCategory(tickets, 'MOANA');
    XLSX.utils.book_append_sheet(workbook, buildMoanaSheet(moanaTickets), 'List Support Moana');
    const filename = `Support_Moana_${dateStamp}.xlsx`;
    XLSX.writeFile(workbook, filename);
    return { filename, count: moanaTickets.length };
  }

  if (mode === 'HUM') {
    const humTickets = filterByCategory(tickets, 'HUM');
    XLSX.utils.book_append_sheet(workbook, buildHumSheet(humTickets), 'HUM Support');
    const filename = `Support_HUM_${dateStamp}.xlsx`;
    XLSX.writeFile(workbook, filename);
    return { filename, count: humTickets.length };
  }

  const wfcTickets = filterByCategory(tickets, 'WFC');
  const moanaTickets = filterByCategory(tickets, 'MOANA');
  const humTickets = filterByCategory(tickets, 'HUM');
  const generalTickets = filterByCategory(tickets, 'GENERAL');

  XLSX.utils.book_append_sheet(workbook, buildSlaReferenceSheet(), 'SLA Reference');
  XLSX.utils.book_append_sheet(workbook, buildWfcSheet(wfcTickets), 'WFC');
  XLSX.utils.book_append_sheet(workbook, buildMoanaSheet(moanaTickets), 'Moana');
  XLSX.utils.book_append_sheet(workbook, buildHumSheet(humTickets), 'HUM');
  if (generalTickets.length > 0) {
    XLSX.utils.book_append_sheet(workbook, buildGeneralSheet(generalTickets), 'General');
  }

  const filename = `Support_All_Categories_${dateStamp}.xlsx`;
  XLSX.writeFile(workbook, filename);
  return { filename, count: tickets.length };
}
